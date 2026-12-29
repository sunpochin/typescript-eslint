import type { TSESLint, TSESTree } from '@typescript-eslint/utils';

import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import * as tsutils from 'ts-api-utils';
import * as ts from 'typescript';

import type {
  InferMessageIdsTypeFromRule,
  InferOptionsTypeFromRule,
} from '../util';

import {
  createRule,
  defineRuleListener,
  getConstrainedTypeAtLocation,
  getParserServices,
  isTypeFlagSet,
} from '../util';
import { getESLintCoreRule } from '../util/getESLintCoreRule';

const baseRule = getESLintCoreRule('no-fallthrough');

export type Options = InferOptionsTypeFromRule<typeof baseRule>;
export type MessageIds = InferMessageIdsTypeFromRule<typeof baseRule>;

const DEFAULT_FALLTHROUGH_COMMENT = /falls?\s?through/iu;
const DIRECTIVES_PATTERN =
  /^(eslint(?:-env|-enable|-disable(?:(?:-next)?-line)?)?|exported|globals?)(?:\s|$)/u;

const ALL_TYPEOF_VALUES = [
  'string',
  'number',
  'bigint',
  'boolean',
  'symbol',
  'undefined',
  'object',
  'function',
] as const;

const defaultOptions: Options = [
  {
    allowEmptyCase: false,
    reportUnusedFallthroughComment: false,
  },
];

interface FlowResult {
  breakLabels: Set<string>;
  breaksUnlabeled: boolean;
  continueLabels: Set<string>;
  continuesUnlabeled: boolean;
  fallsThrough: boolean;
}

function createFlowResult(fallsThrough: boolean): FlowResult {
  return {
    breakLabels: new Set(),
    breaksUnlabeled: false,
    continueLabels: new Set(),
    continuesUnlabeled: false,
    fallsThrough,
  };
}

function mergeParallel(first: FlowResult, second: FlowResult): FlowResult {
  return {
    breakLabels: new Set([...first.breakLabels, ...second.breakLabels]),
    breaksUnlabeled: first.breaksUnlabeled || second.breaksUnlabeled,
    continueLabels: new Set([
      ...first.continueLabels,
      ...second.continueLabels,
    ]),
    continuesUnlabeled: first.continuesUnlabeled || second.continuesUnlabeled,
    fallsThrough: first.fallsThrough || second.fallsThrough,
  };
}

function subtractLabels(
  labels: ReadonlySet<string>,
  toRemove: ReadonlySet<string> | undefined,
): Set<string> {
  if (toRemove == null || toRemove.size === 0) {
    return new Set(labels);
  }
  const result = new Set<string>();
  for (const label of labels) {
    if (!toRemove.has(label)) {
      result.add(label);
    }
  }
  return result;
}

function hasAnyLabel(
  labels: ReadonlySet<string>,
  targets: ReadonlySet<string> | undefined,
): boolean {
  if (targets == null || targets.size === 0) {
    return false;
  }
  for (const label of labels) {
    if (targets.has(label)) {
      return true;
    }
  }
  return false;
}

function isFallthroughComment(
  comment: string,
  fallthroughCommentPattern: RegExp,
): boolean {
  return (
    fallthroughCommentPattern.test(comment) &&
    !DIRECTIVES_PATTERN.test(comment.trim())
  );
}

function getFallthroughComment(
  caseWhichFallsThrough: TSESTree.SwitchCase,
  subsequentCase: TSESTree.SwitchCase,
  sourceCode: Readonly<TSESLint.SourceCode>,
  fallthroughCommentPattern: RegExp,
): TSESTree.Comment | null {
  if (
    caseWhichFallsThrough.consequent.length === 1 &&
    caseWhichFallsThrough.consequent[0].type === AST_NODE_TYPES.BlockStatement
  ) {
    const trailingCloseBrace = sourceCode.getLastToken(
      caseWhichFallsThrough.consequent[0],
    );
    if (trailingCloseBrace != null) {
      const commentInBlock = sourceCode
        .getCommentsBefore(trailingCloseBrace)
        .at(-1);
      if (
        commentInBlock != null &&
        isFallthroughComment(commentInBlock.value, fallthroughCommentPattern)
      ) {
        return commentInBlock;
      }
    }
  }

  const comment = sourceCode.getCommentsBefore(subsequentCase).at(-1);
  if (
    comment != null &&
    isFallthroughComment(comment.value, fallthroughCommentPattern)
  ) {
    return comment;
  }

  return null;
}

function evaluateStaticBoolean(
  expression: TSESTree.Expression,
): boolean | undefined {
  if (
    expression.type === AST_NODE_TYPES.Literal &&
    typeof expression.value === 'boolean'
  ) {
    return expression.value;
  }
  if (expression.type === AST_NODE_TYPES.LogicalExpression) {
    if (expression.operator === '&&') {
      const left = evaluateStaticBoolean(expression.left);
      if (left === false) {
        return false;
      }
      const right = evaluateStaticBoolean(expression.right);
      if (right === false) {
        return false;
      }
      return left === true && right === true ? true : undefined;
    }
    if (expression.operator === '||') {
      const left = evaluateStaticBoolean(expression.left);
      if (left === true) {
        return true;
      }
      const right = evaluateStaticBoolean(expression.right);
      if (right === true) {
        return true;
      }
      return left === false && right === false ? false : undefined;
    }
  }
  return undefined;
}

function isFalseTSExpression(expression: ts.Expression): boolean {
  let node = expression;
  while (ts.isParenthesizedExpression(node)) {
    node = node.expression;
  }
  if (node.kind === ts.SyntaxKind.FalseKeyword) {
    return true;
  }
  if (ts.isBinaryExpression(node)) {
    if (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
      return isFalseTSExpression(node.left) || isFalseTSExpression(node.right);
    }
    if (node.operatorToken.kind === ts.SyntaxKind.BarBarToken) {
      return isFalseTSExpression(node.left) && isFalseTSExpression(node.right);
    }
  }
  return false;
}

function getStringLiteralValue(
  expression: TSESTree.Expression,
): string | undefined {
  if (
    expression.type === AST_NODE_TYPES.Literal &&
    typeof expression.value === 'string'
  ) {
    return expression.value;
  }
  if (
    expression.type === AST_NODE_TYPES.TemplateLiteral &&
    expression.expressions.length === 0
  ) {
    return expression.quasis[0].value.cooked ?? undefined;
  }
  return undefined;
}

function isLoopOrLabeled(statement: TSESTree.Statement): boolean {
  return (
    statement.type === AST_NODE_TYPES.WhileStatement ||
    statement.type === AST_NODE_TYPES.DoWhileStatement ||
    statement.type === AST_NODE_TYPES.ForStatement ||
    statement.type === AST_NODE_TYPES.ForInStatement ||
    statement.type === AST_NODE_TYPES.ForOfStatement ||
    statement.type === AST_NODE_TYPES.LabeledStatement
  );
}

function hasExplicitThisType(node: ts.Node): boolean {
  let current = node.parent;
  let child = node;

  while (!ts.isSourceFile(current)) {
    if (
      ts.isFunctionDeclaration(current) ||
      ts.isFunctionExpression(current) ||
      ts.isMethodDeclaration(current) ||
      ts.isGetAccessorDeclaration(current) ||
      ts.isSetAccessorDeclaration(current) ||
      ts.isConstructorDeclaration(current)
    ) {
      const firstParameter = current.parameters.at(0);
      if (
        firstParameter != null &&
        ts.isIdentifier(firstParameter.name) &&
        firstParameter.name.text === 'this'
      ) {
        return firstParameter.type != null;
      }
      return ts.isClassLike(current.parent);
    }
    if (
      ts.isPropertyDeclaration(current) &&
      current.initializer != null &&
      child === current.initializer
    ) {
      return true;
    }
    if (ts.isClassStaticBlockDeclaration(current)) {
      return true;
    }
    child = current;
    current = current.parent;
  }

  return false;
}

export default createRule<Options, MessageIds>({
  name: 'no-fallthrough',
  meta: {
    type: 'problem',
    defaultOptions,
    docs: {
      description: 'Disallow fallthrough of `case` statements',
      extendsBaseRule: true,
      requiresTypeChecking: true,
    },
    hasSuggestions: baseRule.meta.hasSuggestions,
    messages: baseRule.meta.messages,
    schema: baseRule.meta.schema,
  },
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- For compatibility with ESLint 8, see #12842
  defaultOptions,
  create(context, [options]) {
    const services = getParserServices(context);
    const checker = services.program.getTypeChecker();
    const rules = baseRule.create(context);
    const reportUnusedFallthroughComment =
      options?.reportUnusedFallthroughComment === true;
    const fallthroughCommentPattern = options?.commentPattern
      ? new RegExp(options.commentPattern, 'u')
      : DEFAULT_FALLTHROUGH_COMMENT;

    let previousCase: TSESTree.SwitchCase | null = null;

    function getExplicitTypeOfSymbol(
      symbol: ts.Symbol,
      location: ts.Node,
    ): ts.Type | undefined {
      const resolved = tsutils.isSymbolFlagSet(symbol, ts.SymbolFlags.Alias)
        ? checker.getAliasedSymbol(symbol)
        : symbol;

      if (
        tsutils.isSymbolFlagSet(
          resolved,
          ts.SymbolFlags.Function |
            ts.SymbolFlags.Method |
            ts.SymbolFlags.Class |
            ts.SymbolFlags.ValueModule,
        )
      ) {
        return checker.getTypeOfSymbolAtLocation(resolved, location);
      }

      if (
        tsutils.isSymbolFlagSet(
          resolved,
          ts.SymbolFlags.Variable | ts.SymbolFlags.Property,
        )
      ) {
        const declarations = resolved.getDeclarations();
        const declaration =
          resolved.valueDeclaration ??
          (declarations?.length === 1 ? declarations[0] : undefined);
        if (declaration == null) {
          return undefined;
        }
        // Mapped types (e.g. Readonly<T>) produce transient Property symbols
        // whose declaration points back to the original method/property.
        if (
          ts.isMethodSignature(declaration) ||
          ts.isMethodDeclaration(declaration) ||
          ts.isFunctionDeclaration(declaration)
        ) {
          return checker.getTypeOfSymbolAtLocation(resolved, location);
        }
        if (
          (ts.isVariableDeclaration(declaration) ||
            ts.isPropertyDeclaration(declaration) ||
            ts.isPropertySignature(declaration) ||
            ts.isParameter(declaration)) &&
          declaration.type != null
        ) {
          return checker.getTypeOfSymbolAtLocation(resolved, location);
        }
        if (
          ts.isVariableDeclaration(declaration) &&
          ts.isVariableDeclarationList(declaration.parent) &&
          ts.isForOfStatement(declaration.parent.parent) &&
          getExplicitTypeOfDottedName(declaration.parent.parent.expression) !=
            null
        ) {
          return checker.getTypeOfSymbolAtLocation(resolved, location);
        }
      }

      return undefined;
    }

    // Mirrors TypeScript's `getTypeOfDottedName` so control-flow analysis only
    // treats explicitly typed callees as terminating (avoiding circularity).
    function getExplicitTypeOfDottedName(
      expression: ts.Expression,
    ): ts.Type | undefined {
      if (ts.isParenthesizedExpression(expression)) {
        return getExplicitTypeOfDottedName(expression.expression);
      }
      if (ts.isIdentifier(expression)) {
        const symbol = checker.getSymbolAtLocation(expression);
        return symbol != null
          ? getExplicitTypeOfSymbol(symbol, expression)
          : undefined;
      }
      if (expression.kind === ts.SyntaxKind.ThisKeyword) {
        return hasExplicitThisType(expression)
          ? checker.getTypeAtLocation(expression)
          : undefined;
      }
      if (expression.kind === ts.SyntaxKind.SuperKeyword) {
        return checker.getTypeAtLocation(expression);
      }
      if (ts.isPropertyAccessExpression(expression)) {
        const baseType = getExplicitTypeOfDottedName(expression.expression);
        if (baseType == null) {
          return undefined;
        }
        const propertySymbol = ts.isPrivateIdentifier(expression.name)
          ? checker.getSymbolAtLocation(expression.name)
          : baseType.getProperty(expression.name.text);
        return propertySymbol != null
          ? getExplicitTypeOfSymbol(propertySymbol, expression)
          : undefined;
      }
      return undefined;
    }

    function hasTypePredicateOrNeverReturnType(
      signature: ts.Signature,
    ): boolean {
      if (checker.getTypePredicateOfSignature(signature) != null) {
        return true;
      }
      const declaration = signature.declaration;
      if (
        declaration != null &&
        ts.isFunctionLike(declaration) &&
        declaration.type != null
      ) {
        return isTypeFlagSet(
          checker.getTypeFromTypeNode(declaration.type),
          ts.TypeFlags.Never,
        );
      }
      return false;
    }

    function isTerminatingCallExpressionStatement(
      statement: TSESTree.ExpressionStatement,
    ): boolean {
      const tsStatement = services.esTreeNodeToTSNodeMap.get(statement);
      if (!ts.isCallExpression(tsStatement.expression)) {
        return false;
      }
      const tsCall = tsStatement.expression;
      if (tsCall.expression.kind === ts.SyntaxKind.SuperKeyword) {
        return false;
      }

      const calleeType = getExplicitTypeOfDottedName(tsCall.expression);
      if (calleeType == null) {
        return false;
      }

      const signatures = checker.getSignaturesOfType(
        checker.getApparentType(calleeType),
        ts.SignatureKind.Call,
      );
      const candidate =
        signatures.length === 1 && !signatures[0].typeParameters
          ? signatures[0]
          : signatures.some(hasTypePredicateOrNeverReturnType)
            ? checker.getResolvedSignature(tsCall)
            : undefined;
      if (candidate == null || !hasTypePredicateOrNeverReturnType(candidate)) {
        return false;
      }

      const predicate = checker.getTypePredicateOfSignature(candidate);
      if (
        predicate?.kind === ts.TypePredicateKind.AssertsIdentifier &&
        predicate.type == null
      ) {
        const predicateArgument = tsCall.arguments.at(predicate.parameterIndex);
        if (
          predicateArgument != null &&
          isFalseTSExpression(predicateArgument)
        ) {
          return true;
        }
      }

      return isTypeFlagSet(
        checker.getReturnTypeOfSignature(candidate),
        ts.TypeFlags.Never,
      );
    }

    function isSameUnitType(first: ts.Type, second: ts.Type): boolean {
      if (first === second) {
        return true;
      }
      const firstIsEnum = isTypeFlagSet(first, ts.TypeFlags.EnumLiteral);
      const secondIsEnum = isTypeFlagSet(second, ts.TypeFlags.EnumLiteral);
      if (firstIsEnum !== secondIsEnum) {
        return false;
      }
      if (firstIsEnum) {
        return first.getSymbol() === second.getSymbol();
      }
      if (
        tsutils.isStringLiteralType(first) &&
        tsutils.isStringLiteralType(second)
      ) {
        return first.value === second.value;
      }
      if (
        tsutils.isNumberLiteralType(first) &&
        tsutils.isNumberLiteralType(second)
      ) {
        return first.value === second.value;
      }
      if (
        tsutils.isBigIntLiteralType(first) &&
        tsutils.isBigIntLiteralType(second)
      ) {
        return (
          first.value.base10Value === second.value.base10Value &&
          first.value.negative === second.value.negative
        );
      }
      if (
        tsutils.isBooleanLiteralType(first) &&
        tsutils.isBooleanLiteralType(second)
      ) {
        return (
          checker.isTypeAssignableTo(first, second) &&
          checker.isTypeAssignableTo(second, first)
        );
      }
      if (
        tsutils.isUniqueESSymbolType(first) &&
        tsutils.isUniqueESSymbolType(second)
      ) {
        return first.symbol === second.symbol;
      }
      return false;
    }

    function getPossibleTypeofValues(
      rawType: ts.Type,
    ): readonly string[] | undefined {
      const type = checker.getBaseConstraintOfType(rawType) ?? rawType;
      if (isTypeFlagSet(type, ts.TypeFlags.Never)) {
        return [];
      }
      if (
        isTypeFlagSet(
          type,
          ts.TypeFlags.StringLike | ts.TypeFlags.StringMapping,
        )
      ) {
        return ['string'];
      }
      if (isTypeFlagSet(type, ts.TypeFlags.NumberLike | ts.TypeFlags.Enum)) {
        return ['number'];
      }
      if (isTypeFlagSet(type, ts.TypeFlags.BigIntLike)) {
        return ['bigint'];
      }
      if (isTypeFlagSet(type, ts.TypeFlags.BooleanLike)) {
        return ['boolean'];
      }
      if (isTypeFlagSet(type, ts.TypeFlags.ESSymbolLike)) {
        return ['symbol'];
      }
      if (isTypeFlagSet(type, ts.TypeFlags.Undefined | ts.TypeFlags.Void)) {
        return ['undefined'];
      }
      if (isTypeFlagSet(type, ts.TypeFlags.Null | ts.TypeFlags.NonPrimitive)) {
        return ['object'];
      }
      if (tsutils.isObjectType(type)) {
        if (
          type.getCallSignatures().length > 0 ||
          type.getConstructSignatures().length > 0
        ) {
          return ['function'];
        }
        // Empty anonymous object `{}` includes host-object facts in TypeScript
        // and cannot be exhaustively matched by `typeof` cases.
        if (
          tsutils.isObjectFlagSet(type, ts.ObjectFlags.Anonymous) &&
          checker.getPropertiesOfType(type).length === 0 &&
          checker.getIndexInfosOfType(type).length === 0
        ) {
          return undefined;
        }
        return ['object'];
      }
      if (tsutils.isIntersectionType(type)) {
        const primitiveConstituents = type.types.filter(
          constituent => !tsutils.isObjectType(constituent),
        );
        const candidates =
          primitiveConstituents.length > 0 ? primitiveConstituents : type.types;
        let hasFunction = false;
        let hasObject = false;
        const primitiveValues: string[] = [];
        for (const constituent of candidates) {
          const values = getPossibleTypeofValues(constituent);
          if (values == null) {
            continue;
          }
          for (const value of values) {
            if (value === 'function') {
              hasFunction = true;
            } else if (value === 'object') {
              hasObject = true;
            } else {
              primitiveValues.push(value);
            }
          }
        }
        if (primitiveValues.length > 0) {
          return primitiveValues;
        }
        if (hasFunction) {
          return ['function'];
        }
        return hasObject ? ['object'] : undefined;
      }
      return undefined;
    }

    function isExhaustiveTypeofSwitch(
      caseTests: readonly TSESTree.Expression[],
      operand: TSESTree.Expression,
    ): boolean {
      const covered = new Set<string>();
      for (const caseTest of caseTests) {
        const value = getStringLiteralValue(caseTest);
        if (value == null) {
          return false;
        }
        covered.add(value);
      }
      if (covered.size === 0) {
        return false;
      }

      const operandType = getConstrainedTypeAtLocation(services, operand);
      if (isTypeFlagSet(operandType, ts.TypeFlags.Any | ts.TypeFlags.Unknown)) {
        return ALL_TYPEOF_VALUES.every(value => covered.has(value));
      }

      for (const constituent of tsutils.unionConstituents(operandType)) {
        const possibleValues = getPossibleTypeofValues(constituent);
        if (possibleValues == null) {
          return false;
        }
        if (possibleValues.some(value => !covered.has(value))) {
          return false;
        }
      }
      return true;
    }

    function isExhaustiveSwitchStatement(
      node: TSESTree.SwitchStatement,
      caseTests: readonly TSESTree.Expression[],
    ): boolean {
      if (
        node.discriminant.type === AST_NODE_TYPES.UnaryExpression &&
        node.discriminant.operator === 'typeof'
      ) {
        return isExhaustiveTypeofSwitch(caseTests, node.discriminant.argument);
      }

      const discriminantType = getConstrainedTypeAtLocation(
        services,
        node.discriminant,
      );
      if (isTypeFlagSet(discriminantType, ts.TypeFlags.Never)) {
        return false;
      }

      const discriminantParts = tsutils.unionConstituents(discriminantType);
      if (
        discriminantParts.some(part => !isTypeFlagSet(part, ts.TypeFlags.Unit))
      ) {
        return false;
      }

      const caseTypes: ts.Type[] = [];
      for (const caseTest of caseTests) {
        const caseType = services.getTypeAtLocation(caseTest);
        if (!isTypeFlagSet(caseType, ts.TypeFlags.Unit | ts.TypeFlags.Never)) {
          return false;
        }
        caseTypes.push(caseType);
      }
      if (caseTypes.length === 0) {
        return false;
      }

      return discriminantParts.every(part =>
        caseTypes.some(caseType => isSameUnitType(part, caseType)),
      );
    }

    function analyzeStatementList(
      statements: readonly TSESTree.Statement[],
      useTypeChecking: boolean,
    ): FlowResult {
      let fallsThrough = true;
      let breaksUnlabeled = false;
      let continuesUnlabeled = false;
      const breakLabels = new Set<string>();
      const continueLabels = new Set<string>();

      for (const statement of statements) {
        if (!fallsThrough) {
          break;
        }
        const result = analyzeStatement(statement, useTypeChecking);
        fallsThrough = result.fallsThrough;
        breaksUnlabeled ||= result.breaksUnlabeled;
        continuesUnlabeled ||= result.continuesUnlabeled;
        for (const label of result.breakLabels) {
          breakLabels.add(label);
        }
        for (const label of result.continueLabels) {
          continueLabels.add(label);
        }
      }

      return {
        breakLabels,
        breaksUnlabeled,
        continueLabels,
        continuesUnlabeled,
        fallsThrough,
      };
    }

    function analyzeStatement(
      statement: TSESTree.Statement,
      useTypeChecking: boolean,
      loopLabels?: ReadonlySet<string>,
    ): FlowResult {
      switch (statement.type) {
        case AST_NODE_TYPES.BlockStatement:
          return analyzeStatementList(statement.body, useTypeChecking);

        case AST_NODE_TYPES.ReturnStatement:
        case AST_NODE_TYPES.ThrowStatement:
          return createFlowResult(false);

        case AST_NODE_TYPES.BreakStatement: {
          const result = createFlowResult(false);
          if (statement.label != null) {
            result.breakLabels.add(statement.label.name);
          } else {
            result.breaksUnlabeled = true;
          }
          return result;
        }

        case AST_NODE_TYPES.ContinueStatement: {
          const result = createFlowResult(false);
          if (statement.label != null) {
            result.continueLabels.add(statement.label.name);
          } else {
            result.continuesUnlabeled = true;
          }
          return result;
        }

        case AST_NODE_TYPES.ExpressionStatement:
          return createFlowResult(
            !useTypeChecking ||
              !isTerminatingCallExpressionStatement(statement),
          );

        case AST_NODE_TYPES.IfStatement: {
          const staticValue = evaluateStaticBoolean(statement.test);
          if (staticValue === true) {
            return analyzeStatement(statement.consequent, useTypeChecking);
          }
          if (staticValue === false) {
            return statement.alternate != null
              ? analyzeStatement(statement.alternate, useTypeChecking)
              : createFlowResult(true);
          }
          return mergeParallel(
            analyzeStatement(statement.consequent, useTypeChecking),
            statement.alternate != null
              ? analyzeStatement(statement.alternate, useTypeChecking)
              : createFlowResult(true),
          );
        }

        case AST_NODE_TYPES.SwitchStatement: {
          let anyBreakOut = false;
          let carryFallthrough = false;
          let hasDefault = false;
          let continuesUnlabeled = false;
          const breakLabels = new Set<string>();
          const continueLabels = new Set<string>();
          const caseTests: TSESTree.Expression[] = [];

          for (const switchCase of statement.cases) {
            if (switchCase.test == null) {
              hasDefault = true;
            } else {
              caseTests.push(switchCase.test);
            }
            const caseResult = analyzeStatementList(
              switchCase.consequent,
              useTypeChecking,
            );
            anyBreakOut ||= caseResult.breaksUnlabeled;
            carryFallthrough = caseResult.fallsThrough;
            continuesUnlabeled ||= caseResult.continuesUnlabeled;
            for (const label of caseResult.breakLabels) {
              breakLabels.add(label);
            }
            for (const label of caseResult.continueLabels) {
              continueLabels.add(label);
            }
          }

          return {
            breakLabels,
            breaksUnlabeled: false,
            continueLabels,
            continuesUnlabeled,
            fallsThrough:
              anyBreakOut ||
              carryFallthrough ||
              (!hasDefault &&
                (!useTypeChecking ||
                  !isExhaustiveSwitchStatement(statement, caseTests))),
          };
        }

        case AST_NODE_TYPES.TryStatement: {
          const tryResult = analyzeStatement(statement.block, useTypeChecking);
          const beforeFinally =
            statement.handler != null
              ? mergeParallel(
                  tryResult,
                  analyzeStatement(statement.handler.body, useTypeChecking),
                )
              : tryResult;

          if (statement.finalizer == null) {
            return beforeFinally;
          }

          const finallyResult = analyzeStatement(
            statement.finalizer,
            useTypeChecking,
          );
          if (!finallyResult.fallsThrough) {
            return finallyResult;
          }

          return {
            ...mergeParallel(beforeFinally, finallyResult),
            fallsThrough: beforeFinally.fallsThrough,
          };
        }

        case AST_NODE_TYPES.LabeledStatement: {
          const labelName = statement.label.name;
          const nextLoopLabels = isLoopOrLabeled(statement.body)
            ? new Set([...(loopLabels ?? []), labelName])
            : undefined;
          const bodyResult = analyzeStatement(
            statement.body,
            useTypeChecking,
            nextLoopLabels,
          );
          if (bodyResult.breakLabels.has(labelName)) {
            const remainingBreakLabels = new Set(bodyResult.breakLabels);
            remainingBreakLabels.delete(labelName);
            return {
              ...bodyResult,
              breakLabels: remainingBreakLabels,
              fallsThrough: true,
            };
          }
          return bodyResult;
        }

        case AST_NODE_TYPES.WhileStatement: {
          const staticValue = evaluateStaticBoolean(statement.test);
          if (staticValue === false) {
            return createFlowResult(true);
          }
          const bodyResult = analyzeStatement(statement.body, useTypeChecking);
          return {
            breakLabels: bodyResult.breakLabels,
            breaksUnlabeled: false,
            continueLabels: subtractLabels(
              bodyResult.continueLabels,
              loopLabels,
            ),
            continuesUnlabeled: false,
            fallsThrough:
              staticValue === true ? bodyResult.breaksUnlabeled : true,
          };
        }

        case AST_NODE_TYPES.ForStatement: {
          const staticValue =
            statement.test == null
              ? true
              : evaluateStaticBoolean(statement.test);
          if (staticValue === false) {
            return createFlowResult(true);
          }
          const bodyResult = analyzeStatement(statement.body, useTypeChecking);
          return {
            breakLabels: bodyResult.breakLabels,
            breaksUnlabeled: false,
            continueLabels: subtractLabels(
              bodyResult.continueLabels,
              loopLabels,
            ),
            continuesUnlabeled: false,
            fallsThrough:
              staticValue === true ? bodyResult.breaksUnlabeled : true,
          };
        }

        case AST_NODE_TYPES.ForInStatement:
        case AST_NODE_TYPES.ForOfStatement: {
          const bodyResult = analyzeStatement(statement.body, useTypeChecking);
          return {
            breakLabels: bodyResult.breakLabels,
            breaksUnlabeled: false,
            continueLabels: subtractLabels(
              bodyResult.continueLabels,
              loopLabels,
            ),
            continuesUnlabeled: false,
            fallsThrough: true,
          };
        }

        case AST_NODE_TYPES.DoWhileStatement: {
          const bodyResult = analyzeStatement(statement.body, useTypeChecking);
          const conditionReachable =
            bodyResult.fallsThrough ||
            bodyResult.continuesUnlabeled ||
            hasAnyLabel(bodyResult.continueLabels, loopLabels);
          return {
            breakLabels: bodyResult.breakLabels,
            breaksUnlabeled: false,
            continueLabels: subtractLabels(
              bodyResult.continueLabels,
              loopLabels,
            ),
            continuesUnlabeled: false,
            fallsThrough:
              bodyResult.breaksUnlabeled ||
              (conditionReachable &&
                evaluateStaticBoolean(statement.test) !== true),
          };
        }

        default:
          return createFlowResult(true);
      }
    }

    return defineRuleListener({
      ...rules,

      SwitchCase(node): void {
        if (
          previousCase?.parent === node.parent &&
          previousCase.consequent.length > 0 &&
          analyzeStatementList(previousCase.consequent, false).fallsThrough
        ) {
          const fallthroughComment = getFallthroughComment(
            previousCase,
            node,
            context.sourceCode,
            fallthroughCommentPattern,
          );
          if (fallthroughComment == null || reportUnusedFallthroughComment) {
            const isTerminating = !analyzeStatementList(
              previousCase.consequent,
              true,
            ).fallsThrough;
            if (isTerminating) {
              previousCase = null;
              if (
                reportUnusedFallthroughComment &&
                fallthroughComment != null
              ) {
                context.report({
                  loc: fallthroughComment.loc,
                  messageId: 'unusedFallthroughComment',
                });
              }
              return;
            }
          }
        }
        previousCase = null;
        rules.SwitchCase(node);
      },

      'SwitchCase:exit'(node): void {
        previousCase = node;
        rules['SwitchCase:exit'](node);
      },
    });
  },
});
