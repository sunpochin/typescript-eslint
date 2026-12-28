import * as ts from 'typescript';

import { getDecorators, getModifiers } from '../../src/getModifiers';

function parseStatement(code: string): ts.Statement {
  const sourceFile = ts.createSourceFile(
    'test.ts',
    code,
    ts.ScriptTarget.ESNext,
    /* setParentNodes */ true,
  );
  return sourceFile.statements[0];
}

describe(getModifiers, () => {
  it('returns undefined for nullish nodes', () => {
    expect(getModifiers(null)).toBeUndefined();
    expect(getModifiers(undefined)).toBeUndefined();
  });

  it('returns undefined without touching modifierFlagsCache when modifiers is undefined', () => {
    const statement = parseStatement('const value = 1;');

    expect(getModifiers(statement)).toBeUndefined();
    expect(getModifiers(statement, true)).toBeUndefined();
    expect(
      'modifierFlagsCache' in statement && statement.modifierFlagsCache,
    ).toBe(0);
  });

  it('returns undefined when modifiers is an empty array', () => {
    const classNode = ts.factory.createClassDeclaration(
      [],
      'Empty',
      undefined,
      undefined,
      [],
    );

    expect(getModifiers(classNode)).toBeUndefined();
  });

  it('returns undefined when a node only has decorators', () => {
    const statement = parseStatement('@dec class Foo {}');

    expect(getModifiers(statement)).toBeUndefined();
  });

  it('returns a mutable copy of modifiers when present', () => {
    const statement = parseStatement('export declare class Foo {}');
    const modifiers = getModifiers(statement);

    expect(modifiers?.map(modifier => modifier.kind)).toStrictEqual([
      ts.SyntaxKind.ExportKeyword,
      ts.SyntaxKind.DeclareKeyword,
    ]);

    modifiers?.pop();
    expect(getModifiers(statement)).toHaveLength(2);
  });
});

describe(getDecorators, () => {
  it('returns undefined for nullish nodes', () => {
    expect(getDecorators(null)).toBeUndefined();
    expect(getDecorators(undefined)).toBeUndefined();
  });

  it('returns undefined without touching modifierFlagsCache when modifiers is undefined', () => {
    const statement = parseStatement('class Foo {}');

    expect(getDecorators(statement)).toBeUndefined();
    expect(getDecorators(statement, true)).toBeUndefined();
    expect(
      'modifierFlagsCache' in statement && statement.modifierFlagsCache,
    ).toBe(0);
  });

  it('returns undefined when modifiers is an empty array', () => {
    const classNode = ts.factory.createClassDeclaration(
      [],
      'Empty',
      undefined,
      undefined,
      [],
    );

    expect(getDecorators(classNode)).toBeUndefined();
  });

  it('returns undefined when a node only has modifiers', () => {
    const statement = parseStatement('export class Foo {}');

    expect(getDecorators(statement)).toBeUndefined();
  });

  it('returns decorators when present', () => {
    const statement = parseStatement('@dec export class Foo {}');
    const decorators = getDecorators(statement);

    expect(decorators?.map(decorator => decorator.kind)).toStrictEqual([
      ts.SyntaxKind.Decorator,
    ]);
  });

  it('respects includeIllegalDecorators for nodes that cannot be decorated', () => {
    const statement = parseStatement('@dec function foo() {}');

    expect(getDecorators(statement)).toBeUndefined();
    expect(getDecorators(statement, true)).toHaveLength(1);
  });
});
