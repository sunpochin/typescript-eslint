import type { TSESTree } from '@typescript-eslint/utils';

import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import * as tsutils from 'ts-api-utils';
import * as ts from 'typescript';

import type { UnsafeAssignment } from '../util';
import type * as NativeNoUnsafeArgument from './native/no-unsafe-argument';

import {
  createRule,
  defineRuleListener,
  FunctionSignature,
  getParserServices,
  isTypeAnyArrayType,
  isTypeAnyType,
  isTypeUnknownType,
  isUnsafeAssignment,
  nullThrows,
} from '../util';

function getGenericSignature(
  checker: ts.TypeChecker,
  tsNode: ts.CallExpression | ts.NewExpression | ts.TaggedTemplateExpression,
  calleeType: ts.Type,
  resolvedSignature: ts.Signature,
): ts.Signature | undefined {
  // Explicit type arguments mean the caller intentionally chose the instantiation
  // (for example `foo<any>(x)`), so rely on the resolved signature alone.
  if (tsNode.typeArguments != null) {
    return undefined;
  }

  const declaration = resolvedSignature.declaration;
  if (!declaration) {
    return undefined;
  }

  const nonNullableCalleeType = checker.getNonNullableType(
    checker.getBaseConstraintOfType(calleeType) ?? calleeType,
  );
  const signatureKind = ts.isNewExpression(tsNode)
    ? ts.SignatureKind.Construct
    : ts.SignatureKind.Call;

  const matchingSignatures = checker
    .getSignaturesOfType(nonNullableCalleeType, signatureKind)
    .filter(signature => signature.declaration === declaration);

  if (matchingSignatures.length !== 1) {
    return undefined;
  }

  const [genericSignature] = matchingSignatures;
  return genericSignature.getTypeParameters()?.length
    ? genericSignature
    : undefined;
}

function getEffectiveConstraint(
  type: ts.Type,
  signatureTypeParameters: ReadonlySet<ts.TypeParameter>,
  checker: ts.TypeChecker,
): ts.Type | undefined {
  const baseConstraint = checker.getBaseConstraintOfType(type);
  if (baseConstraint != null) {
    return baseConstraint;
  }

  if (tsutils.isTypeParameter(type)) {
    // Only type parameters owned by this call signature can be inferred to
    // `unknown`; outer type parameters are fixed by the enclosing scope.
    return signatureTypeParameters.has(type) ? undefined : type;
  }

  if (tsutils.isTypeFlagSet(type, ts.TypeFlags.Instantiable)) {
    return undefined;
  }

  if (
    type.isUnion() &&
    type.types.some(
      part =>
        getEffectiveConstraint(part, signatureTypeParameters, checker) == null,
    )
  ) {
    return undefined;
  }

  if (
    type.isIntersection() &&
    type.types.every(
      part =>
        getEffectiveConstraint(part, signatureTypeParameters, checker) == null,
    )
  ) {
    return undefined;
  }

  return type;
}

function isEmptyMapConstructor(senderNode: TSESTree.Node | null): boolean {
  return (
    senderNode?.type === AST_NODE_TYPES.NewExpression &&
    senderNode.callee.type === AST_NODE_TYPES.Identifier &&
    senderNode.callee.name === 'Map' &&
    senderNode.arguments.length === 0 &&
    senderNode.typeArguments == null
  );
}

function isUnsafeConstrainedAssignment(
  sender: ts.Type,
  receiver: ts.Type,
  signatureTypeParameters: ReadonlySet<ts.TypeParameter>,
  checker: ts.TypeChecker,
  senderNode: TSESTree.Node | null,
  visited = new Map<ts.Type, Set<ts.Type>>(),
): false | UnsafeAssignment {
  if (isTypeAnyType(sender)) {
    const effectiveReceiver = getEffectiveConstraint(
      receiver,
      signatureTypeParameters,
      checker,
    );
    if (
      effectiveReceiver == null ||
      isTypeUnknownType(effectiveReceiver) ||
      isTypeAnyType(effectiveReceiver)
    ) {
      return false;
    }

    return { receiver: effectiveReceiver, sender };
  }

  if (!tsutils.isTypeReference(sender)) {
    return false;
  }

  const effectiveReceiver = getEffectiveConstraint(
    receiver,
    signatureTypeParameters,
    checker,
  );
  if (
    effectiveReceiver == null ||
    !tsutils.isTypeReference(effectiveReceiver) ||
    sender.target !== effectiveReceiver.target ||
    isEmptyMapConstructor(senderNode)
  ) {
    return false;
  }

  const alreadyVisited = visited.get(sender);
  if (alreadyVisited) {
    if (alreadyVisited.has(effectiveReceiver)) {
      return false;
    }
    alreadyVisited.add(effectiveReceiver);
  } else {
    visited.set(sender, new Set([effectiveReceiver]));
  }

  const senderTypeArguments = checker.getTypeArguments(sender);
  const receiverTypeArguments = checker.getTypeArguments(effectiveReceiver);
  const typeArgumentCount = Math.min(
    senderTypeArguments.length,
    receiverTypeArguments.length,
  );

  for (let i = 0; i < typeArgumentCount; i += 1) {
    if (
      isUnsafeConstrainedAssignment(
        senderTypeArguments[i],
        receiverTypeArguments[i],
        signatureTypeParameters,
        checker,
        senderNode,
        visited,
      )
    ) {
      return { receiver: effectiveReceiver, sender };
    }
  }

  return false;
}

export type MessageIds =
  'unsafeArgument' | 'unsafeArraySpread' | 'unsafeSpread' | 'unsafeTupleSpread';

export default createRule<[], MessageIds>({
  name: 'no-unsafe-argument',
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow calling a function with a value with type `any`',
      recommended: 'recommended',
      requiresTypeChecking: true,
    },
    messages: {
      unsafeArgument:
        'Unsafe argument of type {{sender}} assigned to a parameter of type {{receiver}}.',
      unsafeArraySpread: 'Unsafe spread of an {{sender}} array type.',
      unsafeSpread: 'Unsafe spread of an {{sender}} type.',
      unsafeTupleSpread:
        'Unsafe spread of a tuple type. The argument is {{sender}} and is assigned to a parameter of type {{receiver}}.',
    },
    schema: [],
  },
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- For compatibility with ESLint 8, see #12842
  defaultOptions: [],

  create(context) {
    const services = getParserServices(context);
    const checker = services.program.getTypeChecker();

    function describeType(type: ts.Type): string {
      if (tsutils.isIntrinsicErrorType(type)) {
        return 'error typed';
      }

      return `\`${checker.typeToString(type)}\``;
    }

    function describeTypeForSpread(type: ts.Type): string {
      if (
        checker.isArrayType(type) &&
        tsutils.isIntrinsicErrorType(checker.getTypeArguments(type)[0])
      ) {
        return 'error';
      }

      return describeType(type);
    }

    function describeTypeForTuple(type: ts.Type): string {
      if (tsutils.isIntrinsicErrorType(type)) {
        return 'error typed';
      }

      return `of type \`${checker.typeToString(type)}\``;
    }

    function checkUnsafeArguments(
      args: TSESTree.CallExpressionArgument[] | TSESTree.Expression[],
      callee: TSESTree.Expression,
      node:
        | TSESTree.CallExpression
        | TSESTree.NewExpression
        | TSESTree.TaggedTemplateExpression,
    ): void {
      if (args.length === 0) {
        return;
      }

      // ignore any-typed calls as these are caught by no-unsafe-call
      const calleeType = services.getTypeAtLocation(callee);
      if (isTypeAnyType(calleeType)) {
        return;
      }

      const tsNode = services.esTreeNodeToTSNodeMap.get(node);
      const resolvedSignature = nullThrows(
        checker.getResolvedSignature(tsNode),
        'Expected the call-like node to resolve to a signature.',
      );
      const signature = FunctionSignature.fromSignature(
        checker,
        resolvedSignature,
        tsNode,
      );
      const genericSignature = getGenericSignature(
        checker,
        tsNode,
        calleeType,
        resolvedSignature,
      );
      const declaredSignature = genericSignature
        ? FunctionSignature.fromSignature(checker, genericSignature, tsNode)
        : null;
      const signatureTypeParameters = new Set(
        genericSignature?.getTypeParameters() ?? [],
      );

      function checkAssignment(
        argumentType: ts.Type,
        parameterType: ts.Type,
        declaredParameterType: ts.Type | null,
        senderNode: TSESTree.Node | null,
      ): false | UnsafeAssignment {
        const result = isUnsafeAssignment(
          argumentType,
          parameterType,
          checker,
          senderNode,
        );
        if (result || declaredParameterType == null) {
          return result;
        }

        return isUnsafeConstrainedAssignment(
          argumentType,
          declaredParameterType,
          signatureTypeParameters,
          checker,
          senderNode,
        );
      }

      if (node.type === AST_NODE_TYPES.TaggedTemplateExpression) {
        // Consumes the first parameter (TemplateStringsArray) of the function called with TaggedTemplateExpression.
        signature.getNextParameterType();
        declaredSignature?.getNextParameterType();
      }

      for (const argument of args) {
        switch (argument.type) {
          // spreads consume
          case AST_NODE_TYPES.SpreadElement: {
            const spreadArgType = services.getTypeAtLocation(argument.argument);

            if (isTypeAnyType(spreadArgType)) {
              // foo(...any)
              context.report({
                node: argument,
                messageId: 'unsafeSpread',
                data: { sender: describeType(spreadArgType) },
              });
            } else if (isTypeAnyArrayType(spreadArgType, checker)) {
              // foo(...any[])

              // TODO - we could break down the spread and compare the array type against each argument
              context.report({
                node: argument,
                messageId: 'unsafeArraySpread',
                data: { sender: describeTypeForSpread(spreadArgType) },
              });
            } else if (checker.isTupleType(spreadArgType)) {
              // foo(...[tuple1, tuple2])
              const spreadTypeArguments =
                checker.getTypeArguments(spreadArgType);
              for (const tupleType of spreadTypeArguments) {
                const parameterType = signature.getNextParameterType();
                const declaredParameterType =
                  declaredSignature?.getNextParameterType() ?? null;
                if (parameterType == null) {
                  continue;
                }
                const result = checkAssignment(
                  tupleType,
                  parameterType,
                  declaredParameterType,
                  // we can't pass the individual tuple members in here as this will most likely be a spread variable
                  // not a spread array
                  null,
                );
                if (result) {
                  context.report({
                    node: argument,
                    messageId: 'unsafeTupleSpread',
                    data: {
                      receiver: describeType(result.receiver),
                      sender: describeTypeForTuple(tupleType),
                    },
                  });
                }
              }
              if (
                spreadArgType.target.combinedFlags & ts.ElementFlags.Variable
              ) {
                // the last element was a rest - so all remaining defined arguments can be considered "consumed"
                // all remaining arguments should be compared against the rest type (if one exists)
                signature.consumeRemainingArguments();
                declaredSignature?.consumeRemainingArguments();
              }
            } else {
              // something that's iterable
              // handling this will be pretty complex - so we ignore it for now
              // TODO - handle generic iterable case
            }
            break;
          }

          default: {
            const parameterType = signature.getNextParameterType();
            const declaredParameterType =
              declaredSignature?.getNextParameterType() ?? null;
            if (parameterType == null) {
              continue;
            }

            const argumentType = services.getTypeAtLocation(argument);
            const result = checkAssignment(
              argumentType,
              parameterType,
              declaredParameterType,
              argument,
            );
            if (result) {
              context.report({
                node: argument,
                messageId: 'unsafeArgument',
                data: {
                  receiver: describeType(result.receiver),
                  sender: describeType(argumentType),
                },
              });
            }
          }
        }
      }
    }

    return defineRuleListener({
      'CallExpression, NewExpression'(node): void {
        checkUnsafeArguments(node.arguments, node.callee, node);
      },
      TaggedTemplateExpression(node): void {
        checkUnsafeArguments(node.quasi.expressions, node.tag, node);
      },
    });
  },

  EXPERIMENTAL_createNative: createDefault => {
    const native =
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only when a native backend is in use
      require('./native/no-unsafe-argument') as typeof NativeNoUnsafeArgument;

    return native.createNative(createDefault);
  },
});
