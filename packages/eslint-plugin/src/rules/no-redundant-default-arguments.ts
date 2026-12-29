import type {
  ParserServicesWithTypeInformation,
  TSESLint,
  TSESTree,
} from '@typescript-eslint/utils';

import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import * as tsutils from 'ts-api-utils';
import * as ts from 'typescript';

import {
  createRule,
  defineRuleListener,
  getParserServices,
  getStaticStringValue,
  isClosingParenToken,
  isCommaToken,
  isNullLiteral,
  isOpeningParenToken,
  isTypeAnyType,
  isTypeUnknownType,
  nullThrows,
  NullThrowsReasons,
} from '../util';

export type Options = [];
export type MessageIds =
  | 'redundantArgument'
  | 'redundantDestructuredArgument'
  | 'redundantProp'
  | 'redundantProperty';

type ConstantValue =
  | { kind: 'emptyArray' }
  | { kind: 'emptyObject' }
  | { kind: 'enumMember'; label: string; symbol: ts.Symbol }
  | { kind: 'literal'; value: bigint | boolean | number | string | null };

interface ObjectPatternDefaults {
  properties: Map<string, PropertyDefault>;
}

interface PropertyDefault {
  defaultValue: ConstantValue | undefined;
  name: string;
  nestedObject: ObjectPatternDefaults | undefined;
}

interface ParameterDefault {
  defaultValue: ConstantValue | undefined;
  name?: string | undefined;
  objectPattern?: ObjectPatternDefaults | undefined;
}

type FunctionDefaults = Map<number, ParameterDefault>;

const INTRINSIC_JSX_NAME = /^[a-z]/;

function areConstantValuesEqual(a: ConstantValue, b: ConstantValue): boolean {
  if (a.kind !== b.kind) {
    return false;
  }

  switch (a.kind) {
    case 'emptyArray':
    case 'emptyObject':
      return true;
    case 'enumMember':
      return b.kind === 'enumMember' && a.symbol === b.symbol;
    case 'literal':
      return b.kind === 'literal' && Object.is(a.value, b.value);
  }
}

function formatConstantValue(constant: ConstantValue): string {
  switch (constant.kind) {
    case 'emptyArray':
      return '[]';
    case 'emptyObject':
      return '{}';
    case 'enumMember':
      return constant.label;
    case 'literal':
      if (typeof constant.value === 'string') {
        return JSON.stringify(constant.value);
      }
      if (typeof constant.value === 'bigint') {
        return `${constant.value}n`;
      }
      if (typeof constant.value === 'number' && Object.is(constant.value, -0)) {
        return '-0';
      }
      return String(constant.value);
  }
}

function unwrapESTreeExpression(
  expression: TSESTree.Expression,
): TSESTree.Expression {
  let current = expression;
  while (
    current.type === AST_NODE_TYPES.TSAsExpression ||
    current.type === AST_NODE_TYPES.TSTypeAssertion ||
    current.type === AST_NODE_TYPES.TSNonNullExpression ||
    current.type === AST_NODE_TYPES.TSSatisfiesExpression
  ) {
    current = current.expression;
  }
  return current;
}

function unwrapTypeScriptExpression(expression: ts.Expression): ts.Expression {
  let current = expression;
  while (
    ts.isAsExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isNonNullExpression(current) ||
    ts.isParenthesizedExpression(current) ||
    ts.isSatisfiesExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function isCandidateConstantExpression(
  expression: TSESTree.Expression,
): boolean {
  const unwrapped = unwrapESTreeExpression(expression);
  switch (unwrapped.type) {
    case AST_NODE_TYPES.Literal:
    case AST_NODE_TYPES.MemberExpression:
      return true;
    case AST_NODE_TYPES.TemplateLiteral:
      return unwrapped.expressions.length === 0;
    case AST_NODE_TYPES.UnaryExpression:
      return (
        (unwrapped.operator === '-' || unwrapped.operator === '+') &&
        isCandidateConstantExpression(unwrapped.argument)
      );
    case AST_NODE_TYPES.ObjectExpression:
      return unwrapped.properties.length === 0;
    case AST_NODE_TYPES.ArrayExpression:
      return unwrapped.elements.length === 0;
    default:
      return false;
  }
}

function hasCandidateCallArgument(
  args: TSESTree.CallExpressionArgument[],
): boolean {
  if (args.length === 0) {
    return false;
  }

  const lastArgument = args[args.length - 1];
  if (
    lastArgument.type !== AST_NODE_TYPES.SpreadElement &&
    isCandidateConstantExpression(lastArgument)
  ) {
    return true;
  }

  for (const argument of args) {
    if (argument.type === AST_NODE_TYPES.SpreadElement) {
      break;
    }
    if (
      argument.type === AST_NODE_TYPES.ObjectExpression &&
      argument.properties.length > 0
    ) {
      return true;
    }
  }

  return false;
}

function hasCandidateJSXAttribute(
  attributes: (TSESTree.JSXAttribute | TSESTree.JSXSpreadAttribute)[],
): boolean {
  let hasCandidate = false;
  for (const attribute of attributes) {
    if (attribute.type === AST_NODE_TYPES.JSXSpreadAttribute) {
      return false;
    }
    if (attribute.name.type !== AST_NODE_TYPES.JSXIdentifier) {
      continue;
    }
    if (attribute.value == null) {
      hasCandidate = true;
    } else if (attribute.value.type === AST_NODE_TYPES.Literal) {
      hasCandidate = true;
    } else if (
      attribute.value.type === AST_NODE_TYPES.JSXExpressionContainer &&
      attribute.value.expression.type !== AST_NODE_TYPES.JSXEmptyExpression
    ) {
      const unwrapped = unwrapESTreeExpression(attribute.value.expression);
      if (
        unwrapped.type === AST_NODE_TYPES.ObjectExpression ||
        isCandidateConstantExpression(unwrapped)
      ) {
        hasCandidate = true;
      }
    }
  }
  return hasCandidate;
}

function resolveSymbolAlias(
  symbol: ts.Symbol,
  checker: ts.TypeChecker,
): ts.Symbol {
  return tsutils.isSymbolFlagSet(symbol, ts.SymbolFlags.Alias)
    ? checker.getAliasedSymbol(symbol)
    : symbol;
}

function getTypeScriptEnumMemberConstant(
  node: ts.Node,
  checker: ts.TypeChecker,
): ConstantValue | undefined {
  const rawSymbol = checker.getSymbolAtLocation(node);
  if (!rawSymbol) {
    return undefined;
  }

  const symbol = resolveSymbolAlias(rawSymbol, checker);
  const declaration = symbol.valueDeclaration;
  if (!declaration || !ts.isEnumMember(declaration)) {
    return undefined;
  }

  if (checker.getConstantValue(declaration) == null) {
    return undefined;
  }

  const enumName = declaration.parent.name.text;
  const label = ts.isIdentifier(declaration.name)
    ? `${enumName}.${declaration.name.text}`
    : `${enumName}[${JSON.stringify(
        ts.isStringLiteral(declaration.name) ||
          ts.isNumericLiteral(declaration.name)
          ? declaration.name.text
          : declaration.name.getText(),
      )}]`;

  return {
    kind: 'enumMember',
    label,
    symbol,
  };
}

function getESTreeConstantValue(
  expression: TSESTree.Expression,
  checker: ts.TypeChecker,
  services: ParserServicesWithTypeInformation,
): ConstantValue | undefined {
  const node = unwrapESTreeExpression(expression);

  switch (node.type) {
    case AST_NODE_TYPES.Literal:
      if (isNullLiteral(node)) {
        return { kind: 'literal', value: null };
      }
      if (
        typeof node.value === 'string' ||
        typeof node.value === 'number' ||
        typeof node.value === 'boolean' ||
        typeof node.value === 'bigint'
      ) {
        return { kind: 'literal', value: node.value };
      }
      return undefined;

    case AST_NODE_TYPES.TemplateLiteral:
      if (node.expressions.length === 0 && node.quasis.length === 1) {
        const cooked = node.quasis[0].value.cooked;
        if (cooked != null) {
          return { kind: 'literal', value: cooked };
        }
      }
      return undefined;

    case AST_NODE_TYPES.UnaryExpression: {
      if (node.operator !== '-' && node.operator !== '+') {
        return undefined;
      }
      const operand = getESTreeConstantValue(node.argument, checker, services);
      if (operand?.kind !== 'literal') {
        return undefined;
      }
      if (typeof operand.value === 'number') {
        return {
          kind: 'literal',
          value: node.operator === '-' ? -operand.value : operand.value,
        };
      }
      if (typeof operand.value === 'bigint' && node.operator === '-') {
        return { kind: 'literal', value: -operand.value };
      }
      return undefined;
    }

    case AST_NODE_TYPES.ObjectExpression:
      return node.properties.length === 0 ? { kind: 'emptyObject' } : undefined;

    case AST_NODE_TYPES.ArrayExpression:
      return node.elements.length === 0 ? { kind: 'emptyArray' } : undefined;

    case AST_NODE_TYPES.MemberExpression:
      return getTypeScriptEnumMemberConstant(
        services.esTreeNodeToTSNodeMap.get(node),
        checker,
      );

    default:
      return undefined;
  }
}

function getTypeScriptConstantValue(
  expression: ts.Expression,
  checker: ts.TypeChecker,
): ConstantValue | undefined {
  const node = unwrapTypeScriptExpression(expression);

  if (ts.isStringLiteralLike(node)) {
    return { kind: 'literal', value: node.text };
  }
  if (ts.isNumericLiteral(node)) {
    return { kind: 'literal', value: Number(node.text) };
  }
  if (ts.isBigIntLiteral(node)) {
    return {
      kind: 'literal',
      value: BigInt(node.text.replaceAll('_', '').slice(0, -1)),
    };
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword) {
    return { kind: 'literal', value: true };
  }
  if (node.kind === ts.SyntaxKind.FalseKeyword) {
    return { kind: 'literal', value: false };
  }
  if (node.kind === ts.SyntaxKind.NullKeyword) {
    return { kind: 'literal', value: null };
  }
  if (ts.isPrefixUnaryExpression(node)) {
    if (
      node.operator !== ts.SyntaxKind.MinusToken &&
      node.operator !== ts.SyntaxKind.PlusToken
    ) {
      return undefined;
    }
    const operand = getTypeScriptConstantValue(node.operand, checker);
    if (operand?.kind !== 'literal') {
      return undefined;
    }
    if (typeof operand.value === 'number') {
      return {
        kind: 'literal',
        value:
          node.operator === ts.SyntaxKind.MinusToken
            ? -operand.value
            : operand.value,
      };
    }
    if (
      typeof operand.value === 'bigint' &&
      node.operator === ts.SyntaxKind.MinusToken
    ) {
      return { kind: 'literal', value: -operand.value };
    }
    return undefined;
  }
  if (ts.isObjectLiteralExpression(node)) {
    return node.properties.length === 0 ? { kind: 'emptyObject' } : undefined;
  }
  if (ts.isArrayLiteralExpression(node)) {
    return node.elements.length === 0 ? { kind: 'emptyArray' } : undefined;
  }
  if (ts.isPropertyAccessExpression(node)) {
    return getTypeScriptEnumMemberConstant(node, checker);
  }
  return undefined;
}

function getTypeScriptPropertyName(
  node: ts.BindingName | ts.PropertyName,
): string | undefined {
  if (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) {
    return node.text;
  }
  if (ts.isNumericLiteral(node)) {
    return String(Number(node.text));
  }
  if (ts.isComputedPropertyName(node)) {
    const unwrapped = unwrapTypeScriptExpression(node.expression);
    if (ts.isStringLiteralLike(unwrapped)) {
      return unwrapped.text;
    }
    if (ts.isNumericLiteral(unwrapped)) {
      return String(Number(unwrapped.text));
    }
  }
  return undefined;
}

function getESTreePropertyName(
  property: TSESTree.Property,
): string | undefined {
  if (!property.computed) {
    if (property.key.type === AST_NODE_TYPES.Identifier) {
      return property.key.name;
    }
    if (
      typeof property.key.value === 'string' ||
      typeof property.key.value === 'number'
    ) {
      return String(property.key.value);
    }
    return undefined;
  }

  return (
    getStaticStringValue(unwrapESTreeExpression(property.key)) ?? undefined
  );
}

function getObjectBindingDefaults(
  pattern: ts.ObjectBindingPattern,
  checker: ts.TypeChecker,
): ObjectPatternDefaults | undefined {
  const properties = new Map<string, PropertyDefault>();

  for (const element of pattern.elements) {
    if (element.dotDotDotToken) {
      continue;
    }

    const name = getTypeScriptPropertyName(
      element.propertyName ?? element.name,
    );
    if (name == null) {
      continue;
    }

    const defaultValue = element.initializer
      ? getTypeScriptConstantValue(element.initializer, checker)
      : undefined;
    const nestedObject = ts.isObjectBindingPattern(element.name)
      ? getObjectBindingDefaults(element.name, checker)
      : undefined;

    if (defaultValue || nestedObject) {
      properties.set(name, {
        name,
        defaultValue,
        nestedObject,
      });
    }
  }

  return properties.size > 0 ? { properties } : undefined;
}

function extractFunctionDefaults(
  declaration: ts.SignatureDeclaration,
  checker: ts.TypeChecker,
): FunctionDefaults {
  const defaults: FunctionDefaults = new Map();
  let runtimeIndex = 0;

  for (const parameter of declaration.parameters) {
    if (ts.isIdentifier(parameter.name) && parameter.name.text === 'this') {
      continue;
    }
    if (parameter.dotDotDotToken) {
      break;
    }

    const defaultValue = parameter.initializer
      ? getTypeScriptConstantValue(parameter.initializer, checker)
      : undefined;

    if (ts.isIdentifier(parameter.name)) {
      if (defaultValue) {
        defaults.set(runtimeIndex, {
          name: parameter.name.text,
          defaultValue,
        });
      }
    } else if (ts.isObjectBindingPattern(parameter.name)) {
      const objectPattern = getObjectBindingDefaults(parameter.name, checker);
      if (defaultValue || objectPattern) {
        defaults.set(runtimeIndex, {
          defaultValue,
          objectPattern,
        });
      }
    }

    runtimeIndex++;
  }

  return defaults;
}

function resolveFunctionFromExpression(
  expression: ts.Expression,
  checker: ts.TypeChecker,
  seen: Set<ts.Symbol>,
): ts.SignatureDeclaration | undefined {
  const unwrapped = unwrapTypeScriptExpression(expression);
  if (ts.isArrowFunction(unwrapped) || ts.isFunctionExpression(unwrapped)) {
    return unwrapped;
  }
  if (ts.isIdentifier(unwrapped)) {
    const symbol = checker.getSymbolAtLocation(unwrapped);
    if (symbol) {
      return resolveFunctionFromSymbol(symbol, checker, seen);
    }
  }
  return undefined;
}

function resolveFunctionFromSymbol(
  rawSymbol: ts.Symbol,
  checker: ts.TypeChecker,
  seen = new Set<ts.Symbol>(),
): ts.SignatureDeclaration | undefined {
  const symbol = resolveSymbolAlias(rawSymbol, checker);
  if (seen.has(symbol)) {
    return undefined;
  }
  seen.add(symbol);

  const declarations = symbol.getDeclarations();
  if (!declarations || declarations.length === 0) {
    return undefined;
  }

  let implementation: ts.SignatureDeclaration | undefined;
  for (const declaration of declarations) {
    if (ts.isFunctionDeclaration(declaration)) {
      if (!declaration.body || implementation) {
        return undefined;
      }
      implementation = declaration;
    } else if (ts.isVariableDeclaration(declaration)) {
      if (
        (ts.getCombinedNodeFlags(declaration) & ts.NodeFlags.Const) === 0 ||
        !declaration.initializer
      ) {
        return undefined;
      }
      const resolved = resolveFunctionFromExpression(
        declaration.initializer,
        checker,
        seen,
      );
      if (!resolved || implementation) {
        return undefined;
      }
      implementation = resolved;
    } else if (ts.isExportAssignment(declaration)) {
      const resolved = resolveFunctionFromExpression(
        declaration.expression,
        checker,
        seen,
      );
      if (!resolved || implementation) {
        return undefined;
      }
      implementation = resolved;
    } else if (ts.isFunctionExpression(declaration)) {
      if (implementation) {
        return undefined;
      }
      implementation = declaration;
    }
  }

  return implementation;
}

function resolveClassFromExpression(
  expression: ts.Expression,
  checker: ts.TypeChecker,
  seen: Set<ts.Symbol>,
): ts.ClassLikeDeclaration | undefined {
  const unwrapped = unwrapTypeScriptExpression(expression);
  if (ts.isClassExpression(unwrapped)) {
    return unwrapped;
  }
  if (ts.isIdentifier(unwrapped) || ts.isPropertyAccessExpression(unwrapped)) {
    const symbol = checker.getSymbolAtLocation(unwrapped);
    if (symbol) {
      return resolveClassFromSymbol(symbol, checker, seen);
    }
  }
  return undefined;
}

function resolveClassFromSymbol(
  rawSymbol: ts.Symbol,
  checker: ts.TypeChecker,
  seen = new Set<ts.Symbol>(),
): ts.ClassLikeDeclaration | undefined {
  const symbol = resolveSymbolAlias(rawSymbol, checker);
  if (seen.has(symbol)) {
    return undefined;
  }
  seen.add(symbol);

  const declarations = symbol.getDeclarations();
  if (!declarations || declarations.length === 0) {
    return undefined;
  }

  let classDeclaration: ts.ClassLikeDeclaration | undefined;
  for (const declaration of declarations) {
    if (ts.isClassDeclaration(declaration)) {
      if (classDeclaration) {
        return undefined;
      }
      classDeclaration = declaration;
    } else if (ts.isVariableDeclaration(declaration)) {
      if (
        (ts.getCombinedNodeFlags(declaration) & ts.NodeFlags.Const) === 0 ||
        !declaration.initializer
      ) {
        return undefined;
      }
      const resolved = resolveClassFromExpression(
        declaration.initializer,
        checker,
        seen,
      );
      if (!resolved || classDeclaration) {
        return undefined;
      }
      classDeclaration = resolved;
    } else if (ts.isExportAssignment(declaration)) {
      const resolved = resolveClassFromExpression(
        declaration.expression,
        checker,
        seen,
      );
      if (!resolved || classDeclaration) {
        return undefined;
      }
      classDeclaration = resolved;
    }
  }

  return classDeclaration;
}

function resolveConstructorFromClass(
  classDeclaration: ts.ClassLikeDeclaration,
  checker: ts.TypeChecker,
  seenClasses = new Set<ts.ClassLikeDeclaration>(),
): ts.ConstructorDeclaration | undefined {
  if (seenClasses.has(classDeclaration)) {
    return undefined;
  }
  seenClasses.add(classDeclaration);

  const constructors = classDeclaration.members.filter(
    ts.isConstructorDeclaration,
  );
  if (constructors.length > 0) {
    if (constructors.length > 1 || !constructors[0].body) {
      return undefined;
    }
    return constructors[0];
  }

  const extendsClause = classDeclaration.heritageClauses?.find(
    clause => clause.token === ts.SyntaxKind.ExtendsKeyword,
  );
  const baseType = extendsClause?.types[0];
  if (!baseType) {
    return undefined;
  }

  const baseClass = resolveClassFromExpression(
    baseType.expression,
    checker,
    new Set(),
  );
  return baseClass
    ? resolveConstructorFromClass(baseClass, checker, seenClasses)
    : undefined;
}

function resolveSingleMethodImplementation(
  symbol: ts.Symbol,
): ts.MethodDeclaration | undefined {
  const declarations = symbol.getDeclarations();
  if (declarations?.length !== 1) {
    return undefined;
  }

  const declaration = declarations[0];
  return ts.isMethodDeclaration(declaration) && declaration.body
    ? declaration
    : undefined;
}

function isNamespaceOrModuleSymbol(
  rawSymbol: ts.Symbol | undefined,
  checker: ts.TypeChecker,
): boolean {
  if (!rawSymbol) {
    return false;
  }
  const symbol = resolveSymbolAlias(rawSymbol, checker);
  return tsutils.isSymbolFlagSet(
    symbol,
    ts.SymbolFlags.ValueModule | ts.SymbolFlags.NamespaceModule,
  );
}

function isParameterOptionalInSignature(
  signature: ts.Signature,
  index: number,
): boolean {
  const parameters = signature.getParameters();
  for (let i = index; i < parameters.length; i++) {
    const parameter = parameters[i];
    if (tsutils.isSymbolFlagSet(parameter, ts.SymbolFlags.Optional)) {
      continue;
    }
    const declaration = parameter.valueDeclaration;
    if (
      declaration != null &&
      ts.isParameter(declaration) &&
      (declaration.questionToken != null ||
        declaration.initializer != null ||
        declaration.dotDotDotToken != null)
    ) {
      continue;
    }
    return false;
  }
  return true;
}

function isPropertyOptionalInType(
  objectType: ts.Type | undefined,
  propertyName: string,
): boolean {
  if (!objectType) {
    return true;
  }

  const constituents = tsutils
    .unionConstituents(objectType)
    .filter(
      part =>
        !tsutils.isTypeFlagSet(
          part,
          ts.TypeFlags.Undefined | ts.TypeFlags.Null,
        ),
    );
  if (constituents.length === 0) {
    return true;
  }

  for (const constituent of constituents) {
    if (isTypeAnyType(constituent) || isTypeUnknownType(constituent)) {
      continue;
    }
    const propertySymbol = constituent.getProperty(propertyName);
    if (
      propertySymbol &&
      !tsutils.isSymbolFlagSet(propertySymbol, ts.SymbolFlags.Optional)
    ) {
      return false;
    }
  }

  return true;
}

function getPropertyTypeFromObjectType(
  objectType: ts.Type | undefined,
  propertyName: string,
  checker: ts.TypeChecker,
  location: ts.Node,
): ts.Type | undefined {
  if (!objectType) {
    return undefined;
  }

  const constituents = tsutils
    .unionConstituents(objectType)
    .filter(
      part =>
        !tsutils.isTypeFlagSet(
          part,
          ts.TypeFlags.Undefined | ts.TypeFlags.Null,
        ),
    );
  if (constituents.length !== 1) {
    return undefined;
  }

  const propertySymbol = constituents[0].getProperty(propertyName);
  return propertySymbol
    ? checker.getTypeOfSymbolAtLocation(propertySymbol, location)
    : undefined;
}

function typeReferencesAnyTypeParameter(
  type: ts.Type,
  typeParameters: ReadonlySet<ts.Type>,
  checker: ts.TypeChecker,
  seen = new Set<ts.Type>(),
): boolean {
  if (seen.has(type)) {
    return false;
  }
  seen.add(type);

  if (typeParameters.has(type)) {
    return true;
  }

  if (type.isUnionOrIntersection()) {
    return type.types.some(part =>
      typeReferencesAnyTypeParameter(part, typeParameters, checker, seen),
    );
  }

  if (tsutils.isTypeReference(type)) {
    return checker
      .getTypeArguments(type)
      .some(arg =>
        typeReferencesAnyTypeParameter(arg, typeParameters, checker, seen),
      );
  }

  if (tsutils.isObjectType(type)) {
    for (const property of type.getProperties()) {
      const propertyType = property.valueDeclaration
        ? checker.getTypeOfSymbolAtLocation(property, property.valueDeclaration)
        : undefined;
      if (
        propertyType &&
        typeReferencesAnyTypeParameter(
          propertyType,
          typeParameters,
          checker,
          seen,
        )
      ) {
        return true;
      }
    }

    for (const indexInfo of checker.getIndexInfosOfType(type)) {
      if (
        typeReferencesAnyTypeParameter(
          indexInfo.type,
          typeParameters,
          checker,
          seen,
        )
      ) {
        return true;
      }
    }

    for (const signature of [
      ...type.getCallSignatures(),
      ...type.getConstructSignatures(),
    ]) {
      if (
        typeReferencesAnyTypeParameter(
          signature.getReturnType(),
          typeParameters,
          checker,
          seen,
        )
      ) {
        return true;
      }
      for (const parameter of signature.getParameters()) {
        const parameterType = parameter.valueDeclaration
          ? checker.getTypeOfSymbolAtLocation(
              parameter,
              parameter.valueDeclaration,
            )
          : undefined;
        if (
          parameterType &&
          typeReferencesAnyTypeParameter(
            parameterType,
            typeParameters,
            checker,
            seen,
          )
        ) {
          return true;
        }
      }
    }
  }

  return false;
}

export default createRule<Options, MessageIds>({
  name: 'no-redundant-default-arguments',
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Disallow passing arguments that are equal to their parameter default values',
      requiresTypeChecking: true,
    },
    fixable: 'code',
    messages: {
      redundantArgument:
        'Argument for `{{name}}` is equal to its default value `{{value}}` and can be omitted.',
      redundantDestructuredArgument:
        'Argument is equal to its default value `{{value}}` and can be omitted.',
      redundantProp:
        'Prop `{{name}}` is equal to its default value `{{value}}` and can be omitted.',
      redundantProperty:
        'Property `{{name}}` is equal to its default value `{{value}}` and can be omitted.',
    },
    schema: [],
  },
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- For compatibility with ESLint 8, see #12842
  defaultOptions: [],
  create(context) {
    const services = getParserServices(context);
    const checker = services.program.getTypeChecker();
    const sourceCode = context.sourceCode;
    const defaultsCache = new Map<ts.SignatureDeclaration, FunctionDefaults>();

    function getCachedDefaults(
      declaration: ts.SignatureDeclaration,
    ): FunctionDefaults {
      const cached = defaultsCache.get(declaration);
      if (cached) {
        return cached;
      }
      const extracted = extractFunctionDefaults(declaration, checker);
      defaultsCache.set(declaration, extracted);
      return extracted;
    }

    function isReassignedInLocalScope(
      identifier: TSESTree.Identifier | TSESTree.JSXIdentifier,
    ): boolean {
      let scope: TSESLint.Scope.Scope | null = sourceCode.getScope(identifier);
      while (scope) {
        const variable = scope.set.get(identifier.name);
        if (variable) {
          return variable.references.some(
            reference => reference.isWrite() && !reference.init,
          );
        }
        scope = scope.upper;
      }
      return false;
    }

    function resolveCallImplementation(
      callee: TSESTree.Expression | TSESTree.Super,
    ): ts.SignatureDeclaration | undefined {
      if (callee.type === AST_NODE_TYPES.Super) {
        const tsCallee = services.esTreeNodeToTSNodeMap.get(callee);
        const callNode = tsCallee.parent;
        if (!ts.isCallExpression(callNode)) {
          return undefined;
        }
        let current = callNode.parent;
        while (!ts.isClassLike(current)) {
          if (ts.isSourceFile(current)) {
            return undefined;
          }
          current = current.parent;
        }
        const extendsClause = current.heritageClauses?.find(
          clause => clause.token === ts.SyntaxKind.ExtendsKeyword,
        );
        const baseType = extendsClause?.types[0];
        if (!baseType) {
          return undefined;
        }
        const baseClass = resolveClassFromExpression(
          baseType.expression,
          checker,
          new Set(),
        );
        return baseClass
          ? resolveConstructorFromClass(baseClass, checker)
          : undefined;
      }

      const unwrapped = unwrapESTreeExpression(callee);

      if (
        unwrapped.type === AST_NODE_TYPES.ArrowFunctionExpression ||
        unwrapped.type === AST_NODE_TYPES.FunctionExpression
      ) {
        return services.esTreeNodeToTSNodeMap.get(unwrapped);
      }

      if (unwrapped.type === AST_NODE_TYPES.Identifier) {
        if (isReassignedInLocalScope(unwrapped)) {
          return undefined;
        }
        const symbol = services.getSymbolAtLocation(unwrapped);
        return symbol ? resolveFunctionFromSymbol(symbol, checker) : undefined;
      }

      if (unwrapped.type === AST_NODE_TYPES.MemberExpression) {
        const tsMember = services.esTreeNodeToTSNodeMap.get(unwrapped);
        const memberSymbol = checker.getSymbolAtLocation(tsMember);
        if (!memberSymbol) {
          return undefined;
        }

        if (unwrapped.object.type === AST_NODE_TYPES.Super) {
          return resolveSingleMethodImplementation(memberSymbol);
        }

        const objectSymbol = services.getSymbolAtLocation(unwrapped.object);
        if (isNamespaceOrModuleSymbol(objectSymbol, checker)) {
          return resolveFunctionFromSymbol(memberSymbol, checker);
        }

        const method = resolveSingleMethodImplementation(memberSymbol);
        if (method) {
          if (
            ts.isPrivateIdentifier(method.name) ||
            (ts.getCombinedModifierFlags(method) & ts.ModifierFlags.Private) !==
              0
          ) {
            return method;
          }

          // Static methods called directly on a concrete class cannot be
          // polymorphically overridden by a subclass.
          if (
            (ts.getCombinedModifierFlags(method) & ts.ModifierFlags.Static) !==
              0 &&
            objectSymbol &&
            resolveClassFromSymbol(objectSymbol, checker)
          ) {
            return method;
          }
        }
      }

      return undefined;
    }

    function resolveNewImplementation(
      callee: TSESTree.Expression,
    ): ts.ConstructorDeclaration | undefined {
      const unwrapped = unwrapESTreeExpression(callee);

      if (unwrapped.type === AST_NODE_TYPES.ClassExpression) {
        return resolveConstructorFromClass(
          services.esTreeNodeToTSNodeMap.get(unwrapped),
          checker,
        );
      }

      if (unwrapped.type === AST_NODE_TYPES.Identifier) {
        if (isReassignedInLocalScope(unwrapped)) {
          return undefined;
        }
        const symbol = services.getSymbolAtLocation(unwrapped);
        const classDeclaration = symbol
          ? resolveClassFromSymbol(symbol, checker)
          : undefined;
        return classDeclaration
          ? resolveConstructorFromClass(classDeclaration, checker)
          : undefined;
      }

      if (unwrapped.type === AST_NODE_TYPES.MemberExpression) {
        const objectSymbol = services.getSymbolAtLocation(unwrapped.object);
        if (!isNamespaceOrModuleSymbol(objectSymbol, checker)) {
          return undefined;
        }
        const tsMember = services.esTreeNodeToTSNodeMap.get(unwrapped);
        const memberSymbol = checker.getSymbolAtLocation(tsMember);
        const classDeclaration = memberSymbol
          ? resolveClassFromSymbol(memberSymbol, checker)
          : undefined;
        return classDeclaration
          ? resolveConstructorFromClass(classDeclaration, checker)
          : undefined;
      }

      return undefined;
    }

    function resolveJSXImplementation(
      name: TSESTree.JSXTagNameExpression,
    ): ts.SignatureDeclaration | undefined {
      if (name.type === AST_NODE_TYPES.JSXIdentifier) {
        if (
          INTRINSIC_JSX_NAME.test(name.name) ||
          isReassignedInLocalScope(name)
        ) {
          return undefined;
        }
        const symbol = services.getSymbolAtLocation(name);
        return symbol ? resolveFunctionFromSymbol(symbol, checker) : undefined;
      }

      if (name.type === AST_NODE_TYPES.JSXMemberExpression) {
        const objectSymbol = services.getSymbolAtLocation(name.object);
        if (!isNamespaceOrModuleSymbol(objectSymbol, checker)) {
          return undefined;
        }
        const memberSymbol = services.getSymbolAtLocation(name.property);
        return memberSymbol
          ? resolveFunctionFromSymbol(memberSymbol, checker)
          : undefined;
      }

      return undefined;
    }

    function getDeclaredTypeParameters(
      implementation: ts.SignatureDeclaration,
      hasExplicitTypeArguments: boolean,
    ): {
      declaredSignature: ts.Signature | undefined;
      typeParameters: ReadonlySet<ts.Type> | undefined;
    } {
      if (hasExplicitTypeArguments) {
        return { declaredSignature: undefined, typeParameters: undefined };
      }

      const declaredSignature =
        checker.getSignatureFromDeclaration(implementation);
      const signatureTypeParameters = declaredSignature?.typeParameters;
      if (!signatureTypeParameters || signatureTypeParameters.length === 0) {
        return { declaredSignature, typeParameters: undefined };
      }

      return {
        declaredSignature,
        typeParameters: new Set(signatureTypeParameters),
      };
    }

    function getOuterArgumentTokens(
      argument: TSESTree.CallExpressionArgument,
      callOpenParen: TSESTree.Token,
    ): {
      firstToken: TSESTree.Token;
      lastToken: TSESTree.Token;
      parenTokens: TSESTree.Token[];
    } {
      let firstToken = nullThrows(
        sourceCode.getFirstToken(argument),
        NullThrowsReasons.MissingToken('first token', argument.type),
      );
      let lastToken = nullThrows(
        sourceCode.getLastToken(argument),
        NullThrowsReasons.MissingToken('last token', argument.type),
      );
      const parenTokens: TSESTree.Token[] = [];

      while (true) {
        const previousToken = sourceCode.getTokenBefore(firstToken);
        const nextToken = sourceCode.getTokenAfter(lastToken);
        if (
          previousToken &&
          nextToken &&
          previousToken !== callOpenParen &&
          isOpeningParenToken(previousToken) &&
          isClosingParenToken(nextToken)
        ) {
          parenTokens.push(previousToken, nextToken);
          firstToken = previousToken;
          lastToken = nextToken;
        } else {
          break;
        }
      }

      return { firstToken, lastToken, parenTokens };
    }

    function removeTrailingArguments(
      fixer: TSESLint.RuleFixer,
      node: TSESTree.CallExpression | TSESTree.NewExpression,
      fromIndex: number,
    ): TSESLint.RuleFix | TSESLint.RuleFix[] {
      const openParenAnchor = node.typeArguments ?? node.callee;
      const callOpenParen = nullThrows(
        sourceCode.getTokenAfter(openParenAnchor, isOpeningParenToken),
        NullThrowsReasons.MissingToken('opening parenthesis', node.type),
      );

      const firstArgBounds = getOuterArgumentTokens(
        node.arguments[fromIndex],
        callOpenParen,
      );
      const lastArgBounds = getOuterArgumentTokens(
        node.arguments[node.arguments.length - 1],
        callOpenParen,
      );

      const tokenBeforeFirst =
        fromIndex > 0
          ? nullThrows(
              sourceCode.getTokenBefore(firstArgBounds.firstToken),
              NullThrowsReasons.MissingToken('comma', node.type),
            )
          : undefined;
      const tokenAfterLast = sourceCode.getTokenAfter(lastArgBounds.lastToken);
      const trailingComma =
        tokenAfterLast && isCommaToken(tokenAfterLast)
          ? tokenAfterLast
          : undefined;

      const startToken = tokenBeforeFirst ?? firstArgBounds.firstToken;
      const endToken = trailingComma ?? lastArgBounds.lastToken;

      if (!sourceCode.commentsExistBetween(startToken, endToken)) {
        return fixer.removeRange([startToken.range[0], endToken.range[1]]);
      }

      const fixes: TSESLint.RuleFix[] = [];
      if (tokenBeforeFirst) {
        fixes.push(fixer.remove(tokenBeforeFirst));
      }

      for (let index = fromIndex; index < node.arguments.length; index++) {
        const argument = node.arguments[index];
        const bounds = getOuterArgumentTokens(argument, callOpenParen);
        for (const paren of bounds.parenTokens) {
          fixes.push(fixer.remove(paren));
        }
        for (const token of sourceCode.getTokens(argument)) {
          fixes.push(fixer.remove(token));
        }
        if (index < node.arguments.length - 1) {
          const comma = sourceCode.getTokenAfter(bounds.lastToken);
          if (comma && isCommaToken(comma)) {
            fixes.push(fixer.remove(comma));
          }
        }
      }

      if (trailingComma) {
        fixes.push(fixer.remove(trailingComma));
      }

      return fixes;
    }

    function removeObjectProperty(
      fixer: TSESLint.RuleFixer,
      objectNode: TSESTree.ObjectExpression,
      property: TSESTree.Property,
      index: number,
    ): TSESLint.RuleFix | TSESLint.RuleFix[] {
      const openBrace = nullThrows(
        sourceCode.getFirstToken(objectNode),
        NullThrowsReasons.MissingToken('opening brace', objectNode.type),
      );
      const closeBrace = nullThrows(
        sourceCode.getLastToken(objectNode),
        NullThrowsReasons.MissingToken('closing brace', objectNode.type),
      );

      if (
        objectNode.properties.length === 1 &&
        !sourceCode.commentsExistBetween(openBrace, closeBrace)
      ) {
        return fixer.removeRange([openBrace.range[1], closeBrace.range[0]]);
      }

      const tokenAfter = sourceCode.getTokenAfter(property);
      const trailingComma =
        tokenAfter && isCommaToken(tokenAfter) ? tokenAfter : undefined;

      if (index < objectNode.properties.length - 1) {
        const nextProperty = objectNode.properties[index + 1];
        const firstToken = nullThrows(
          sourceCode.getFirstToken(property),
          NullThrowsReasons.MissingToken('first token', property.type),
        );
        const nextFirstToken = nullThrows(
          sourceCode.getFirstToken(nextProperty),
          NullThrowsReasons.MissingToken('first token', nextProperty.type),
        );

        if (!sourceCode.commentsExistBetween(firstToken, nextFirstToken)) {
          return fixer.removeRange([property.range[0], nextProperty.range[0]]);
        }

        const fixes = sourceCode
          .getTokens(property)
          .map(token => fixer.remove(token));
        if (trailingComma) {
          fixes.push(fixer.remove(trailingComma));
        }
        return fixes;
      }

      const tokenBefore =
        index > 0 ? sourceCode.getTokenBefore(property) : undefined;
      const commaBefore =
        tokenBefore && isCommaToken(tokenBefore) ? tokenBefore : undefined;
      const startToken =
        commaBefore ??
        nullThrows(
          sourceCode.getFirstToken(property),
          NullThrowsReasons.MissingToken('first token', property.type),
        );
      const endToken =
        trailingComma ??
        nullThrows(
          sourceCode.getLastToken(property),
          NullThrowsReasons.MissingToken('last token', property.type),
        );

      if (!sourceCode.commentsExistBetween(startToken, endToken)) {
        return fixer.removeRange([startToken.range[0], endToken.range[1]]);
      }

      const fixes: TSESLint.RuleFix[] = [];
      if (commaBefore && !trailingComma) {
        fixes.push(fixer.remove(commaBefore));
      }
      for (const token of sourceCode.getTokens(property)) {
        fixes.push(fixer.remove(token));
      }
      if (trailingComma) {
        fixes.push(fixer.remove(trailingComma));
      }
      return fixes;
    }

    function removeJSXAttribute(
      fixer: TSESLint.RuleFixer,
      attribute: TSESTree.JSXAttribute,
    ): TSESLint.RuleFix | TSESLint.RuleFix[] {
      const tokenBefore = nullThrows(
        sourceCode.getTokenBefore(attribute),
        NullThrowsReasons.MissingToken(
          'token before attribute',
          attribute.type,
        ),
      );
      const lastToken = nullThrows(
        sourceCode.getLastToken(attribute),
        NullThrowsReasons.MissingToken('last token', attribute.type),
      );

      if (!sourceCode.commentsExistBetween(tokenBefore, lastToken)) {
        return fixer.removeRange([tokenBefore.range[1], attribute.range[1]]);
      }

      return sourceCode.getTokens(attribute).map(token => fixer.remove(token));
    }

    function checkObjectExpression(
      objectNode: TSESTree.ObjectExpression,
      patternDefaults: ObjectPatternDefaults,
      resolvedObjectType: ts.Type | undefined,
      declaredObjectType: ts.Type | undefined,
      typeParameters: ReadonlySet<ts.Type> | undefined,
      typeLocation: ts.Node,
    ): void {
      const nameCounts = new Map<string, number>();

      for (const property of objectNode.properties) {
        if (property.type === AST_NODE_TYPES.SpreadElement) {
          return;
        }
        const name = getESTreePropertyName(property);
        if (name == null) {
          if (property.computed) {
            return;
          }
          continue;
        }
        nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
      }

      for (let index = 0; index < objectNode.properties.length; index++) {
        const property = objectNode.properties[index];
        if (
          property.type !== AST_NODE_TYPES.Property ||
          property.kind !== 'init' ||
          property.value.type === AST_NODE_TYPES.ArrayPattern ||
          property.value.type === AST_NODE_TYPES.ObjectPattern
        ) {
          continue;
        }

        const name = getESTreePropertyName(property);
        if (name == null || (nameCounts.get(name) ?? 0) > 1) {
          continue;
        }

        const propertyDefault = patternDefaults.properties.get(name);
        if (!propertyDefault) {
          continue;
        }

        const value = property.value;

        if (propertyDefault.defaultValue) {
          const constant = getESTreeConstantValue(value, checker, services);
          if (
            constant &&
            areConstantValuesEqual(constant, propertyDefault.defaultValue) &&
            isPropertyOptionalInType(resolvedObjectType, name)
          ) {
            const declaredPropertyType =
              typeParameters && declaredObjectType
                ? getPropertyTypeFromObjectType(
                    declaredObjectType,
                    name,
                    checker,
                    typeLocation,
                  )
                : undefined;

            if (
              !typeParameters ||
              !declaredPropertyType ||
              !typeReferencesAnyTypeParameter(
                declaredPropertyType,
                typeParameters,
                checker,
              )
            ) {
              context.report({
                node: property,
                messageId: 'redundantProperty',
                data: {
                  name: propertyDefault.name,
                  value: formatConstantValue(propertyDefault.defaultValue),
                },
                fix: fixer =>
                  removeObjectProperty(fixer, objectNode, property, index),
              });
              continue;
            }
          }
        }

        if (propertyDefault.nestedObject) {
          const unwrappedValue = unwrapESTreeExpression(value);
          if (unwrappedValue.type === AST_NODE_TYPES.ObjectExpression) {
            const nestedResolvedType = getPropertyTypeFromObjectType(
              resolvedObjectType,
              name,
              checker,
              typeLocation,
            );
            const nestedDeclaredType = getPropertyTypeFromObjectType(
              declaredObjectType,
              name,
              checker,
              typeLocation,
            );
            checkObjectExpression(
              unwrappedValue,
              propertyDefault.nestedObject,
              nestedResolvedType,
              nestedDeclaredType,
              typeParameters,
              typeLocation,
            );
          }
        }
      }
    }

    function checkCallLike(
      node: TSESTree.CallExpression | TSESTree.NewExpression,
      implementation: ts.SignatureDeclaration,
    ): void {
      const defaults = getCachedDefaults(implementation);
      if (defaults.size === 0) {
        return;
      }

      const tsNode = services.esTreeNodeToTSNodeMap.get(node);
      const resolvedSignature = checker.getResolvedSignature(tsNode);
      if (!resolvedSignature) {
        return;
      }

      // Skip overloaded callables: removing an argument can switch overloads.
      if (node.callee.type !== AST_NODE_TYPES.Super) {
        const calleeType = services.getTypeAtLocation(node.callee);
        const signatures =
          node.type === AST_NODE_TYPES.NewExpression
            ? calleeType.getConstructSignatures()
            : calleeType.getCallSignatures();
        if (signatures.length > 1) {
          return;
        }
      }

      const { declaredSignature, typeParameters } = getDeclaredTypeParameters(
        implementation,
        node.typeArguments != null,
      );

      const alignedArguments: TSESTree.Expression[] = [];
      for (const argument of node.arguments) {
        if (argument.type === AST_NODE_TYPES.SpreadElement) {
          break;
        }
        alignedArguments.push(argument);
      }

      let alignedEnd = alignedArguments.length;

      if (alignedArguments.length === node.arguments.length) {
        const redundantArguments: {
          argument: TSESTree.Expression;
          defaultValue: ConstantValue;
          index: number;
          name: string | undefined;
        }[] = [];

        for (let index = alignedArguments.length - 1; index >= 0; index--) {
          const argument = alignedArguments[index];
          const parameterDefault = defaults.get(index);
          if (!parameterDefault?.defaultValue) {
            break;
          }

          const constant = getESTreeConstantValue(argument, checker, services);
          if (
            !constant ||
            !areConstantValuesEqual(constant, parameterDefault.defaultValue) ||
            !isParameterOptionalInSignature(resolvedSignature, index)
          ) {
            break;
          }

          if (typeParameters && declaredSignature) {
            const declaredParams = declaredSignature.getParameters();
            if (index < declaredParams.length) {
              const declaredParamType = checker.getTypeOfSymbolAtLocation(
                declaredParams[index],
                implementation,
              );
              if (
                typeReferencesAnyTypeParameter(
                  declaredParamType,
                  typeParameters,
                  checker,
                )
              ) {
                break;
              }
            }
          }

          redundantArguments.push({
            name: parameterDefault.name,
            argument,
            defaultValue: parameterDefault.defaultValue,
            index,
          });
          alignedEnd = index;
        }

        redundantArguments.reverse();
        for (const {
          name,
          argument,
          defaultValue,
          index,
        } of redundantArguments) {
          const value = formatConstantValue(defaultValue);
          if (name != null) {
            context.report({
              node: argument,
              messageId: 'redundantArgument',
              data: {
                name,
                value,
              },
              fix: fixer => removeTrailingArguments(fixer, node, index),
            });
          } else {
            context.report({
              node: argument,
              messageId: 'redundantDestructuredArgument',
              data: {
                value,
              },
              fix: fixer => removeTrailingArguments(fixer, node, index),
            });
          }
        }
      }

      const resolvedParameters = resolvedSignature.getParameters();
      const declaredParameters = declaredSignature?.getParameters();

      for (let index = 0; index < alignedEnd; index++) {
        const objectPattern = defaults.get(index)?.objectPattern;
        if (!objectPattern) {
          continue;
        }
        const unwrapped = unwrapESTreeExpression(alignedArguments[index]);
        if (unwrapped.type !== AST_NODE_TYPES.ObjectExpression) {
          continue;
        }

        const resolvedObjectType =
          index < resolvedParameters.length
            ? checker.getTypeOfSymbolAtLocation(
                resolvedParameters[index],
                tsNode,
              )
            : undefined;
        const declaredObjectType =
          declaredParameters && index < declaredParameters.length
            ? checker.getTypeOfSymbolAtLocation(
                declaredParameters[index],
                implementation,
              )
            : undefined;

        checkObjectExpression(
          unwrapped,
          objectPattern,
          resolvedObjectType,
          declaredObjectType,
          typeParameters,
          implementation,
        );
      }
    }

    function checkJSXElement(node: TSESTree.JSXOpeningElement): void {
      if (
        node.attributes.length === 0 ||
        !hasCandidateJSXAttribute(node.attributes)
      ) {
        return;
      }

      const implementation = resolveJSXImplementation(node.name);
      if (!implementation) {
        return;
      }

      const defaults = getCachedDefaults(implementation);
      const propDefaults = defaults.get(0)?.objectPattern;
      if (!propDefaults) {
        return;
      }

      const componentType = services.getTypeAtLocation(node.name);
      const signatures = componentType.getCallSignatures();
      if (signatures.length !== 1) {
        return;
      }

      const resolvedSignature = signatures[0];
      const tsName = services.esTreeNodeToTSNodeMap.get(node.name);
      const resolvedParams = resolvedSignature.getParameters();
      const resolvedPropsType =
        resolvedParams.length > 0
          ? checker.getTypeOfSymbolAtLocation(resolvedParams[0], tsName)
          : undefined;

      const { declaredSignature, typeParameters } = getDeclaredTypeParameters(
        implementation,
        node.typeArguments != null,
      );
      const declaredParams = declaredSignature?.getParameters();
      const declaredPropsType =
        declaredParams && declaredParams.length > 0
          ? checker.getTypeOfSymbolAtLocation(declaredParams[0], implementation)
          : undefined;

      const hasElementChildren = node.parent.children.length > 0;

      const nameCounts = new Map<string, number>();
      for (const attribute of node.attributes) {
        if (
          attribute.type === AST_NODE_TYPES.JSXAttribute &&
          attribute.name.type === AST_NODE_TYPES.JSXIdentifier
        ) {
          nameCounts.set(
            attribute.name.name,
            (nameCounts.get(attribute.name.name) ?? 0) + 1,
          );
        }
      }

      for (const attribute of node.attributes) {
        if (
          attribute.type !== AST_NODE_TYPES.JSXAttribute ||
          attribute.name.type !== AST_NODE_TYPES.JSXIdentifier
        ) {
          continue;
        }

        const name = attribute.name.name;
        if (
          name === 'key' ||
          (name === 'children' && hasElementChildren) ||
          (nameCounts.get(name) ?? 0) > 1
        ) {
          continue;
        }

        const propDefault = propDefaults.properties.get(name);
        if (!propDefault) {
          continue;
        }

        let constant: ConstantValue | undefined;
        let objectExpression: TSESTree.ObjectExpression | undefined;

        if (attribute.value == null) {
          constant = { kind: 'literal', value: true };
        } else if (attribute.value.type === AST_NODE_TYPES.Literal) {
          constant = getESTreeConstantValue(attribute.value, checker, services);
        } else if (
          attribute.value.type === AST_NODE_TYPES.JSXExpressionContainer &&
          attribute.value.expression.type !== AST_NODE_TYPES.JSXEmptyExpression
        ) {
          constant = getESTreeConstantValue(
            attribute.value.expression,
            checker,
            services,
          );
          const unwrapped = unwrapESTreeExpression(attribute.value.expression);
          if (unwrapped.type === AST_NODE_TYPES.ObjectExpression) {
            objectExpression = unwrapped;
          }
        }

        if (
          propDefault.defaultValue &&
          constant &&
          areConstantValuesEqual(constant, propDefault.defaultValue) &&
          isPropertyOptionalInType(resolvedPropsType, name)
        ) {
          const declaredPropType =
            typeParameters && declaredPropsType
              ? getPropertyTypeFromObjectType(
                  declaredPropsType,
                  name,
                  checker,
                  implementation,
                )
              : undefined;

          if (
            !typeParameters ||
            !declaredPropType ||
            !typeReferencesAnyTypeParameter(
              declaredPropType,
              typeParameters,
              checker,
            )
          ) {
            context.report({
              node: attribute,
              messageId: 'redundantProp',
              data: {
                name: propDefault.name,
                value: formatConstantValue(propDefault.defaultValue),
              },
              fix: fixer => removeJSXAttribute(fixer, attribute),
            });
            continue;
          }
        }

        if (propDefault.nestedObject && objectExpression) {
          const nestedResolvedType = getPropertyTypeFromObjectType(
            resolvedPropsType,
            name,
            checker,
            implementation,
          );
          const nestedDeclaredType = getPropertyTypeFromObjectType(
            declaredPropsType,
            name,
            checker,
            implementation,
          );
          checkObjectExpression(
            objectExpression,
            propDefault.nestedObject,
            nestedResolvedType,
            nestedDeclaredType,
            typeParameters,
            implementation,
          );
        }
      }
    }

    return defineRuleListener({
      CallExpression(node) {
        if (!hasCandidateCallArgument(node.arguments)) {
          return;
        }
        const implementation = resolveCallImplementation(node.callee);
        if (implementation) {
          checkCallLike(node, implementation);
        }
      },

      JSXOpeningElement: checkJSXElement,

      NewExpression(node) {
        if (!hasCandidateCallArgument(node.arguments)) {
          return;
        }
        const implementation = resolveNewImplementation(node.callee);
        if (implementation) {
          checkCallLike(node, implementation);
        }
      },
    });
  },
});
