import { noFormat, RuleTester } from '@typescript-eslint/rule-tester';
import * as path from 'node:path';

import rule from '../../../src/rules/no-unused-vars';
import { collectVariables } from '../../../src/util';
import { getFixturesRootDir } from '../../RuleTester';

const ruleTester = new RuleTester({
  languageOptions: {
    parserOptions: {
      ecmaFeatures: {},
      ecmaVersion: 6,
      sourceType: 'module',
    },
  },
});

const withMetaParserOptions = {
  projectService: true,
  tsconfigRootDir: path.join(getFixturesRootDir(), 'withmeta'),
};

// this is used to ensure that the caching the utility does does not impact the results done by no-unused-vars
ruleTester.defineRule('collect-unused-vars', {
  create(context) {
    collectVariables(context);
    return {};
  },
  meta: {
    messages: {},
    schema: [],
    type: 'problem',
  },
});

ruleTester.run('no-unused-vars', rule, {
  assertionOptions: {
    requireData: true,
  },
  valid: [
    `
import { ClassDecoratorFactory } from 'decorators';
@ClassDecoratorFactory()
export class Foo {}
    `,
    `
import { ClassDecorator } from 'decorators';
@ClassDecorator
export class Foo {}
    `,
    `
import { AccessorDecoratorFactory } from 'decorators';
export class Foo {
  @AccessorDecoratorFactory(true)
  get bar() {}
}
    `,
    `
import { AccessorDecorator } from 'decorators';
export class Foo {
  @AccessorDecorator
  set bar() {}
}
    `,
    `
import { MethodDecoratorFactory } from 'decorators';
export class Foo {
  @MethodDecoratorFactory(false)
  bar() {}
}
    `,
    `
import { MethodDecorator } from 'decorators';
export class Foo {
  @MethodDecorator
  static bar() {}
}
    `,
    `
import { ConstructorParameterDecoratorFactory } from 'decorators';
export class Service {
  constructor(
    @ConstructorParameterDecoratorFactory(APP_CONFIG) config: AppConfig,
  ) {
    this.title = config.title;
  }
}
    `,
    `
import { ConstructorParameterDecorator } from 'decorators';
export class Foo {
  constructor(@ConstructorParameterDecorator bar) {
    this.bar = bar;
  }
}
    `,
    `
import { ParameterDecoratorFactory } from 'decorators';
export class Qux {
  bar(@ParameterDecoratorFactory(true) baz: number) {
    console.log(baz);
  }
}
    `,
    `
import { ParameterDecorator } from 'decorators';
export class Foo {
  static greet(@ParameterDecorator name: string) {
    return name;
  }
}
    `,
    `
import { Input, Output, EventEmitter } from 'decorators';
export class SomeComponent {
  @Input() data;
  @Output()
  click = new EventEmitter();
}
    `,
    `
import { configurable } from 'decorators';
export class A {
  @configurable(true) static prop1;

  @configurable(false)
  static prop2;
}
    `,
    `
import { foo, bar } from 'decorators';
export class B {
  @foo x;

  @bar
  y;
}
    `,
    `
interface Base {}
class Thing implements Base {}
new Thing();
    `,
    `
interface Base {}
const a: Base = {};
console.log(a);
    `,
    `
import { Foo } from 'foo';
function bar<T>(): T {}
bar<Foo>();
    `,
    `
import { Foo } from 'foo';
const bar = function <T>(): T {};
bar<Foo>();
    `,
    `
import { Foo } from 'foo';
const bar = <T,>(): T => {};
bar<Foo>();
    `,
    `
import { Foo } from 'foo';
<Foo>(<T,>(): T => {})();
    `,
    `
import { Nullable } from 'nullable';
const a: Nullable<string> = 'hello';
console.log(a);
    `,
    `
import { Nullable } from 'nullable';
import { SomeOther } from 'other';
const a: Nullable<SomeOther> = 'hello';
console.log(a);
    `,
    `
import { Nullable } from 'nullable';
const a: Nullable | undefined = 'hello';
console.log(a);
    `,
    `
import { Nullable } from 'nullable';
const a: Nullable & undefined = 'hello';
console.log(a);
    `,
    `
import { Nullable } from 'nullable';
import { SomeOther } from 'other';
const a: Nullable<SomeOther[]> = 'hello';
console.log(a);
    `,
    `
import { Nullable } from 'nullable';
import { SomeOther } from 'other';
const a: Nullable<Array<SomeOther>> = 'hello';
console.log(a);
    `,
    `
import { Nullable } from 'nullable';
const a: Array<Nullable> = 'hello';
console.log(a);
    `,
    `
import { Nullable } from 'nullable';
const a: Nullable[] = 'hello';
console.log(a);
    `,
    `
import { Nullable } from 'nullable';
const a: Array<Nullable[]> = 'hello';
console.log(a);
    `,
    `
import { Nullable } from 'nullable';
const a: Array<Array<Nullable>> = 'hello';
console.log(a);
    `,
    `
import { Nullable } from 'nullable';
import { SomeOther } from 'other';
const a: Array<Nullable<SomeOther>> = 'hello';
console.log(a);
    `,
    `
import { Nullable } from 'nullable';
import { Component } from 'react';
class Foo implements Component<Nullable> {}

new Foo();
    `,
    `
import { Nullable } from 'nullable';
import { Component } from 'react';
class Foo extends Component<Nullable, {}> {}
new Foo();
    `,
    `
import { Nullable } from 'nullable';
import { SomeOther } from 'some';
import { Component } from 'react';
class Foo extends Component<Nullable<SomeOther>, {}> {}
new Foo();
    `,
    `
import { Nullable } from 'nullable';
import { SomeOther } from 'some';
import { Component } from 'react';
class Foo implements Component<Nullable<SomeOther>, {}> {}
new Foo();
    `,
    `
import { Nullable } from 'nullable';
import { SomeOther } from 'some';
import { Component, Component2 } from 'react';
class Foo implements Component<Nullable<SomeOther>, {}>, Component2 {}
new Foo();
    `,
    `
import { Nullable } from 'nullable';
import { Another } from 'some';
class A {
  do = (a: Nullable<Another>) => {
    console.log(a);
  };
}
new A();
    `,
    `
import { Nullable } from 'nullable';
import { Another } from 'some';
class A {
  do(a: Nullable<Another>) {
    console.log(a);
  }
}
new A();
    `,
    `
import { Nullable } from 'nullable';
import { Another } from 'some';
class A {
  do(): Nullable<Another> {
    return null;
  }
}
new A();
    `,
    `
import { Nullable } from 'nullable';
import { Another } from 'some';
export interface A {
  do(a: Nullable<Another>);
}
    `,
    `
import { Nullable } from 'nullable';
import { Another } from 'some';
export interface A {
  other: Nullable<Another>;
}
    `,
    `
import { Nullable } from 'nullable';
function foo(a: Nullable) {
  console.log(a);
}
foo();
    `,
    `
import { Nullable } from 'nullable';
function foo(): Nullable {
  return null;
}
foo();
    `,
    `
import { Nullable } from 'nullable';
import { SomeOther } from 'some';
class A extends Nullable<SomeOther> {
  other: Nullable<Another>;
}
new A();
    `,
    `
import { Nullable } from 'nullable';
import { SomeOther } from 'some';
import { Another } from 'some';
class A extends Nullable<SomeOther> {
  do(a: Nullable<Another>) {
    console.log(a);
  }
}
new A();
    `,
    `
import { Nullable } from 'nullable';
import { SomeOther } from 'some';
import { Another } from 'some';
export interface A extends Nullable<SomeOther> {
  other: Nullable<Another>;
}
    `,
    `
import { Nullable } from 'nullable';
import { SomeOther } from 'some';
import { Another } from 'some';
export interface A extends Nullable<SomeOther> {
  do(a: Nullable<Another>);
}
    `,
    `
import { Foo } from './types';

class Bar<T extends Foo> {
  prop: T;
}

new Bar<number>();
    `,
    `
import { Foo, Bar } from './types';

class Baz<T extends Foo & Bar> {
  prop: T;
}

new Baz<any>();
    `,
    `
import { Foo } from './types';

class Bar<T = Foo> {
  prop: T;
}

new Bar<number>();
    `,
    `
import { Foo } from './types';

class Foo<T = any> {
  prop: T;
}

new Foo();
    `,
    `
import { Foo } from './types';

class Foo<T = {}> {
  prop: T;
}

new Foo();
    `,
    `
import { Foo } from './types';

class Foo<T extends {} = {}> {
  prop: T;
}

new Foo();
    `,
    `
type Foo = 'a' | 'b' | 'c';
type Bar = number;

export const map: { [name in Foo]: Bar } = {
  a: 1,
  b: 2,
  c: 3,
};
    `,
    // 4.1 remapped mapped type
    `
type Foo = 'a' | 'b' | 'c';
type Bar = number;

export const map: { [name in Foo as string]: Bar } = {
  a: 1,
  b: 2,
  c: 3,
};
    `,
    `
import { Nullable } from 'nullable';
class A<T> {
  bar: T;
}
new A<Nullable>();
    `,
    `
import { Nullable } from 'nullable';
import { SomeOther } from 'other';
function foo<T extends Nullable>(): T {}
foo<SomeOther>();
    `,
    `
import { Nullable } from 'nullable';
import { SomeOther } from 'other';
class A<T extends Nullable> {
  bar: T;
}
new A<SomeOther>();
    `,
    `
import { Nullable } from 'nullable';
import { SomeOther } from 'other';
interface A<T extends Nullable> {
  bar: T;
}
export const a: A<SomeOther> = {
  foo: 'bar',
};
    `,
    // https://github.com/bradzacher/eslint-plugin-typescript/issues/150
    `
export class App {
  constructor(private logger: Logger) {
    console.log(this.logger);
  }
}
    `,
    `
export class App {
  constructor(bar: string);
  constructor(private logger: Logger) {
    console.log(this.logger);
  }
}
    `,
    `
export class App {
  constructor(
    baz: string,
    private logger: Logger,
  ) {
    console.log(baz);
    console.log(this.logger);
  }
}
    `,
    `
export class App {
  constructor(
    baz: string,
    private logger: Logger,
    private bar: () => void,
  ) {
    console.log(this.logger);
    this.bar();
  }
}
    `,
    `
export class App {
  constructor(private logger: Logger) {}
  meth() {
    console.log(this.logger);
  }
}
    `,
    // https://github.com/bradzacher/eslint-plugin-typescript/issues/126
    `
import { Component, Vue } from 'vue-property-decorator';
import HelloWorld from './components/HelloWorld.vue';

@Component({
  components: {
    HelloWorld,
  },
})
export default class App extends Vue {}
    `,
    // https://github.com/bradzacher/eslint-plugin-typescript/issues/189
    `
import firebase, { User } from 'firebase/app';
// initialize firebase project
firebase.initializeApp({});
export function authenticated(cb: (user: User | null) => void): void {
  firebase.auth().onAuthStateChanged(user => cb(user));
}
    `,
    // https://github.com/bradzacher/eslint-plugin-typescript/issues/33
    `
import { Foo } from './types';
export class Bar<T extends Foo> {
  prop: T;
}
    `,
    `
import webpack from 'webpack';
export default function webpackLoader(this: webpack.loader.LoaderContext) {}
    `,
    `
import execa, { Options as ExecaOptions } from 'execa';
export function foo(options: ExecaOptions): execa {
  options();
}
    `,
    `
import { Foo, Bar } from './types';
export class Baz<F = Foo & Bar> {
  prop: F;
}
    `,
    `
// warning 'B' is defined but never used
export const a: Array<{ b: B }> = [];
    `,
    `
export enum FormFieldIds {
  PHONE = 'phone',
  EMAIL = 'email',
}
    `,
    `
enum FormFieldIds {
  PHONE = 'phone',
  EMAIL = 'email',
}
export interface IFoo {
  fieldName: FormFieldIds;
}
    `,
    `
enum FormFieldIds {
  PHONE = 'phone',
  EMAIL = 'email',
}
export interface IFoo {
  fieldName: FormFieldIds.EMAIL;
}
    `,
    // https://github.com/typescript-eslint/typescript-eslint/issues/25
    `
import * as fastify from 'fastify';
import { Server, IncomingMessage, ServerResponse } from 'http';
const server: fastify.FastifyInstance<Server, IncomingMessage, ServerResponse> =
  fastify({});
server.get('/ping');
    `,
    // https://github.com/typescript-eslint/typescript-eslint/issues/61
    `
declare namespace Foo {
  function bar(line: string, index: number | null, tabSize: number): number;
  var baz: string;
}
console.log(Foo);
    `,
    `
import foo from 'foo';
export interface Bar extends foo.i18n {}
    `,
    `
import foo from 'foo';
import bar from 'foo';
export interface Bar extends foo.i18n<bar> {}
    `,
    {
      // https://github.com/typescript-eslint/typescript-eslint/issues/141
      code: `
import { TypeA } from './interface';
export const a = <GenericComponent<TypeA> />;
      `,
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
    {
      // https://github.com/typescript-eslint/typescript-eslint/issues/160
      code: `
const text = 'text';
export function Foo() {
  return (
    <div>
      <input type="search" size={30} placeholder={text} />
    </div>
  );
}
      `,
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
    // https://github.com/eslint/typescript-eslint-parser/issues/535
    `
import { observable } from 'mobx';
export default class ListModalStore {
  @observable
  orderList: IObservableArray<BizPurchaseOrderTO> = observable([]);
}
    `,
    // https://github.com/typescript-eslint/typescript-eslint/issues/122#issuecomment-462008078
    `
import { Dec, TypeA, Class } from 'test';
export default class Foo {
  constructor(
    @Dec(Class)
    private readonly prop: TypeA<Class>,
  ) {}
}
    `,
    `
import { Dec, TypeA, Class } from 'test';
export default class Foo {
  constructor(
    @Dec(Class)
    ...prop: TypeA<Class>
  ) {
    prop();
  }
}
    `,
    `
export function foo(): void;
export function foo(): void;
export function foo(): void {}
    `,
    `
export function foo(a: number): number;
export function foo(a: string): string;
export function foo(a: number | string): number | string {
  return a;
}
    `,
    `
export function foo<T>(a: number): T;
export function foo<T>(a: string): T;
export function foo<T>(a: number | string): T {
  return a;
}
    `,
    `
export type T = {
  new (): T;
  new (arg: number): T;
  new <T>(arg: number): T;
};
    `,
    `
export type T = new () => T;
export type T = new (arg: number) => T;
export type T = new <T>(arg: number) => T;
    `,
    `
enum Foo {
  a,
}
export type T = {
  [Foo.a]: 1;
};
    `,
    `
type Foo = string;
export class Bar {
  [x: Foo]: any;
}
    `,
    `
type Foo = string;
export class Bar {
  [x: Foo]: Foo;
}
    `,
    `
namespace Foo {
  export const Foo = 1;
}

export { Foo };
    `,
    `
export namespace Foo {
  export const item: Foo = 1;
}
    `,
    `
namespace foo.bar {
  export interface User {
    name: string;
  }
}
    `,
    // exported self-referencing types
    `
export interface Foo {
  bar: string;
  baz: Foo['bar'];
}
    `,
    `
export type Bar = Array<Bar>;
    `,
    // declaration merging
    `
function Foo() {}

namespace Foo {
  export const x = 1;
}

export { Foo };
    `,
    `
class Foo {}

namespace Foo {
  export const x = 1;
}

export { Foo };
    `,
    `
namespace Foo {}

const Foo = 1;

export { Foo };
    `,
    `
type Foo = {
  error: Error | null;
};

export function foo() {
  return new Promise<Foo>();
}
    `,
    // https://github.com/typescript-eslint/typescript-eslint/issues/5152
    `
export function foo<T>(value: T): T {
  return { value };
}
export type Foo<T> = typeof foo<T>;
    `,
    // https://github.com/typescript-eslint/typescript-eslint/issues/2331
    {
      code: `
export interface Event<T> {
  (
    listener: (e: T) => any,
    thisArgs?: any,
    disposables?: Disposable[],
  ): Disposable;
}
      `,
      options: [
        {
          args: 'after-used',
          argsIgnorePattern: '^_',
          ignoreRestSiblings: true,
          varsIgnorePattern: '^_$',
        },
      ],
    },
    // https://github.com/typescript-eslint/typescript-eslint/issues/2369
    `
export class Test {
  constructor(@Optional() value: number[] = []) {
    console.log(value);
  }
}

function Optional() {
  return () => {};
}
    `,
    // https://github.com/typescript-eslint/typescript-eslint/issues/2417
    `
import { FooType } from './fileA';

export abstract class Foo {
  protected abstract readonly type: FooType;
}
    `,
    // https://github.com/typescript-eslint/typescript-eslint/issues/2449
    `
export type F<A extends unknown[]> = (...a: A) => unknown;
    `,
    `
import { Foo } from './bar';
export type F<A extends unknown[]> = (...a: Foo<A>) => unknown;
    `,
    // https://github.com/typescript-eslint/typescript-eslint/issues/2452
    `
type StyledPaymentProps = {
  isValid: boolean;
};

export const StyledPayment = styled.div<StyledPaymentProps>\`\`;
    `,
    // https://github.com/typescript-eslint/typescript-eslint/issues/2453
    `
import type { foo } from './a';
export type Bar = typeof foo;
    `,
    // https://github.com/typescript-eslint/typescript-eslint/issues/2456
    {
      code: `
interface Foo {}
type Bar = {};
declare class Clazz {}
declare function func();
declare enum Enum {}
declare namespace Name {}
declare const v1;
declare var v2;
declare let v3;
declare const { v4 };
declare const { v4: v5 };
declare const [v6];
      `,
      filename: 'foo.d.ts',
    },
    // https://github.com/typescript-eslint/typescript-eslint/issues/2459
    `
export type Test<U> = U extends (k: infer I) => void ? I : never;
    `,
    `
export type Test<U> = U extends { [k: string]: infer I } ? I : never;
    `,
    `
export type Test<U> = U extends (arg: {
  [k: string]: (arg2: infer I) => void;
}) => void
  ? I
  : never;
    `,
    // https://github.com/typescript-eslint/typescript-eslint/issues/6253
    `
export type Test<T> = T extends (T extends unknown ? infer R : never)
  ? R
  : never;
    `,
    `
export type Test<T> = T extends (T extends {} ? NonNullable<infer R> : infer R)
  ? { [P in keyof R]: R[P] }
  : never;
    `,
    `
export type Test<T> = T extends (
  [infer A] extends [string] ? (arg: infer B) => void : never
)
  ? [A, B]
  : never;
    `,
    // https://github.com/typescript-eslint/typescript-eslint/issues/2455
    {
      code: `
import React from 'react';

export const ComponentFoo: React.FC = () => {
  return <div>Foo Foo</div>;
};
      `,
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
    {
      code: `
import { h } from 'some-other-jsx-lib';

export const ComponentFoo: h.FC = () => {
  return <div>Foo Foo</div>;
};
      `,
      languageOptions: {
        parserOptions: { ecmaFeatures: { jsx: true }, jsxPragma: 'h' },
      },
    },
    {
      code: `
import { Fragment } from 'react';

export const ComponentFoo: Fragment = () => {
  return <>Foo Foo</>;
};
      `,
      languageOptions: {
        parserOptions: {
          ecmaFeatures: { jsx: true },
          jsxFragmentName: 'Fragment',
        },
      },
    },
    {
      code: `
/* @jsx MD */
/* @jsxFrag Fragment */
import MD from '..';
import { Fragment } from '.';
<>Test</>;
      `,
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
    {
      code: `
/** @jsxRuntime classic */
/** @jsx jsx */
import { jsx } from '@emotion/react';

export const ComponentFoo = () => {
  return <div>Foo Foo</div>;
};
      `,
      languageOptions: {
        parserOptions: { ecmaFeatures: { jsx: true }, jsxPragma: null },
      },
    },
    `
declare module 'foo' {
  type Test = 1;
}
    `,
    `
declare module 'foo' {
  type Test = 1;
  const x: Test = 1;
  export = x;
}
    `,
    // https://github.com/typescript-eslint/typescript-eslint/issues/2523
    `
declare global {
  interface Foo {}
}
    `,
    `
declare global {
  namespace jest {
    interface Matchers<R> {
      toBeSeven: () => R;
    }
  }
}
    `,
    `
export declare namespace Foo {
  namespace Bar {
    namespace Baz {
      namespace Bam {
        const x = 1;
      }
    }
  }
}
    `,
    `
class Foo<T> {
  value: T;
}
class Bar<T> {
  foo = Foo<T>;
}
new Bar();
    `,
    {
      code: `
declare namespace A {
  export interface A {}
}
      `,
      filename: 'foo.d.ts',
    },
    {
      code: `
declare function A(A: string): string;
      `,
      filename: 'foo.d.ts',
    },
    // 4.1 template literal types
    {
      code: `
type Color = 'red' | 'blue';
type Quantity = 'one' | 'two';
export type SeussFish = \`\${Quantity | Color} fish\`;
      `,
    },
    {
      code: noFormat`
type VerticalAlignment = "top" | "middle" | "bottom";
type HorizontalAlignment = "left" | "center" | "right";

export declare function setAlignment(value: \`\${VerticalAlignment}-\${HorizontalAlignment}\`): void;
      `,
    },
    {
      code: noFormat`
type EnthusiasticGreeting<T extends string> = \`\${Uppercase<T>} - \${Lowercase<T>} - \${Capitalize<T>} - \${Uncapitalize<T>}\`;
export type HELLO = EnthusiasticGreeting<"heLLo">;
      `,
    },
    // https://github.com/typescript-eslint/typescript-eslint/issues/2714
    {
      code: `
interface IItem {
  title: string;
  url: string;
  children?: IItem[];
}
      `,
      // unreported because it's in a decl file, even though it's only self-referenced
      filename: 'foo.d.ts',
    },
    // https://github.com/typescript-eslint/typescript-eslint/issues/2648
    {
      code: `
namespace _Foo {
  export const bar = 1;
  export const baz = Foo.bar;
}
      `,
      // ignored by pattern, even though it's only self-referenced
      options: [{ varsIgnorePattern: '^_' }],
    },
    {
      code: `
interface _Foo {
  a: string;
  b: Foo;
}
      `,
      // ignored by pattern, even though it's only self-referenced
      options: [{ varsIgnorePattern: '^_' }],
    },
    // https://github.com/typescript-eslint/typescript-eslint/issues/2844
    `
/* eslint @rule-tester/collect-unused-vars: "error" */
declare module 'next-auth' {
  interface User {
    id: string;
    givenName: string;
    familyName: string;
  }
}
    `,
    // https://github.com/typescript-eslint/typescript-eslint/issues/2972
    {
      code: `
import { TestGeneric, Test } from 'fake-module';

declare function deco(..._param: any): any;
export class TestClass {
  @deco
  public test(): TestGeneric<Test> {}
}
      `,
      languageOptions: { parserOptions: withMetaParserOptions },
    },
    // https://github.com/typescript-eslint/typescript-eslint/issues/5577
    `
function foo() {}

export class Foo {
  constructor() {
    foo();
  }
}
    `,
    {
      code: `
function foo() {}

export class Foo {
  static {}

  constructor() {
    foo();
  }
}
      `,
    },
    `
interface Foo {
  bar: string;
}
export const Foo = 'bar';
    `,
    `
export const Foo = 'bar';
interface Foo {
  bar: string;
}
    `,
    `
let foo = 1;
foo ??= 2;
    `,
    `
let foo = 1;
foo &&= 2;
    `,
    `
let foo = 1;
foo ||= 2;
    `,
    `
const foo = 1;
export = foo;
    `,
    `
const Foo = 1;
interface Foo {
  bar: string;
}
export = Foo;
    `,
    `
interface Foo {
  bar: string;
}
export = Foo;
    `,
    `
type Foo = 1;
export = Foo;
    `,
    `
type Foo = 1;
export = {} as Foo;
    `,
    `
declare module 'foo' {
  type Foo = 1;
  export = Foo;
}
    `,
    `
namespace Foo {
  export const foo = 1;
}
export namespace Bar {
  export import TheFoo = Foo;
}
    `,
    {
      code: `
type _Foo = 1;
export const x: _Foo = 1;
      `,
      options: [{ reportUsedIgnorePattern: false, varsIgnorePattern: '^_' }],
    },
    `
export const foo: number = 1;

export type Foo = typeof foo;
    `,
    `
export const Both = 0;
export type Both = typeof Both;
    `,
    `
import { foo } from 'foo';

export type Foo = typeof foo;

export const bar = (): Foo => foo;
    `,
    `
import { SomeType } from 'foo';

export const value = 1234 as typeof SomeType;
    `,
    `
import { foo } from 'foo';

export type Bar = typeof foo;
    `,
    `
const Value = 123;
console.log(Value);
export type Value = typeof Value;
    `,
    `
export const Foo = 1;

namespace Foo {
  export type T = string;
}
    `,
    {
      code: `
export enum Foo {
  _A,
}
      `,
      options: [{ reportUsedIgnorePattern: true, varsIgnorePattern: '_' }],
    },
    `
const command = (): ParameterDecorator => {
  return () => {};
};

export class Foo {
  bar(@command() command: string) {
    console.log(command);
  }
}
    `,
    {
      code: `
export namespace Foo {
  const foo: 1234;
}
      `,
      filename: 'foo.d.ts',
    },
    {
      code: `
declare module 'foo' {
  const foo: 1234;
}
      `,
      filename: 'foo.d.ts',
    },
    {
      code: `
const foo: 1234;
      `,
      filename: 'foo.d.ts',
    },
    {
      code: `
export namespace Foo {
  export import Bar = Something.Bar;
  const foo: 1234;
}
      `,
      filename: 'foo.d.ts',
    },
    {
      code: `
declare module 'foo' {
  export import Bar = Something.Bar;
  const foo: 1234;
}
      `,
      filename: 'foo.d.ts',
    },
    {
      code: `
export import Bar = Something.Bar;
const foo: 1234;
      `,
      filename: 'foo.d.ts',
    },
    {
      code: `
declare module 'foo' {
  export import Bar = Something.Bar;
  const foo: 1234;
  export const bar: string;
  export namespace NS {
    const baz: 1234;
  }
}
      `,
      filename: 'foo.d.ts',
    },
    {
      code: `
export namespace Foo {
  export import Bar = Something.Bar;
  const foo: 1234;
  export const bar: string;
  export namespace NS {
    const baz: 1234;
  }
}
      `,
      filename: 'foo.d.ts',
    },
    {
      code: `
export import Bar = Something.Bar;
const foo: 1234;
export const bar: string;
export namespace NS {
  const baz: 1234;
}
      `,
      filename: 'foo.d.ts',
    },
    {
      code: `
export namespace Foo {
  const foo: 1234;
  export const bar: string;
  export namespace NS {
    const baz: 1234;
  }
}
      `,
      filename: 'foo.d.ts',
    },
    {
      code: `
export namespace Foo {
  type Foo = 1;
  type Bar = 1;

  export default function foo(): Bar;
}
      `,
      filename: 'foo.d.ts',
    },
    {
      code: `
declare module 'foo' {
  type Foo = 1;
  type Bar = 1;

  export default function foo(): Bar;
}
      `,
      filename: 'foo.d.ts',
    },
    {
      code: `
type Foo = 1;
type Bar = 1;

export default function foo(): Bar;
      `,
      filename: 'foo.d.ts',
    },
    {
      code: `
class Foo {}
declare class Bar {}
      `,
      filename: 'foo.d.ts',
    },
    {
      code: `
using resource = getResource();
resource;
      `,
      // `using` declarations require TS 5.2
      dependencyConstraints: { typescript: '5.2' },
      languageOptions: {
        parserOptions: {
          ecmaVersion: 2026,
        },
      },
    },
    {
      code: `
using resource = getResource();
      `,
      // `using` declarations require TS 5.2
      dependencyConstraints: { typescript: '5.2' },
      languageOptions: {
        parserOptions: {
          ecmaVersion: 2026,
        },
      },
      options: [{ ignoreUsingDeclarations: true }],
    },
    {
      code: `
await using resource = getResource();
      `,
      // `using` declarations require TS 5.2
      dependencyConstraints: { typescript: '5.2' },
      languageOptions: {
        parserOptions: {
          ecmaVersion: 2026,
        },
      },
      options: [{ ignoreUsingDeclarations: true }],
    },
    {
      code: `
export function g(a: string, b: unknown) {
  const c: typeof b = b;
  return c;
}
      `,
      options: [{ args: 'after-used' }],
    },
    `
import type * as T from 'a.js';

export class Bar<T> implements T.Foo {
  someMethod(value: T): void {
    console.log(value);
  }
}
    `,
    `
export namespace B3 {
  namespace T {
    export interface I<U = 1> {
      prop: U;
    }
  }

  export class Foo<T> implements T.I<T> {}
}
    `,
    `
export namespace Three {
  namespace T {
    export type Foo<U = 1> = U;
  }

  export type Foo<T> = T.Foo<T>;
}
    `,
  ],

  invalid: [
    {
      code: `
import type * as T from 'a.js';

export class Bar<T> implements T.Foo {}
      `,
      errors: [
        {
          column: 18,
          data: {
            action: 'defined',
            additional: '',
            varName: 'T',
          },
          endColumn: 19,
          endLine: 4,
          line: 4,
          messageId: 'unusedVar',
        },
      ],
    },
    {
      code: `
export namespace B1 {
  namespace T {
    export interface I<U = 1> {
      prop: U;
    }
  }

  export class Foo<T> implements T.I {}
}
      `,
      errors: [
        {
          column: 20,
          data: {
            action: 'defined',
            additional: '',
            varName: 'T',
          },
          endColumn: 21,
          endLine: 9,
          line: 9,
          messageId: 'unusedVar',
        },
      ],
    },
    {
      code: `
export namespace One {
  namespace T {
    export type Foo<U = 1> = U;
  }

  export type Foo<T> = T.Foo;
}
      `,
      errors: [
        {
          column: 19,
          data: {
            action: 'defined',
            additional: '',
            varName: 'T',
          },
          endColumn: 20,
          endLine: 7,
          line: 7,
          messageId: 'unusedVar',
        },
      ],
    },
    {
      code: `
export namespace Two {
  namespace T {
    export type Foo<U = 1> = U;
  }

  export type Foo<T> = T;
}
      `,
      errors: [
        {
          column: 13,
          data: {
            action: 'defined',
            additional: '',
            varName: 'T',
          },
          endColumn: 14,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'T' },
              messageId: 'removeUnusedVar',
              output: `
export namespace Two {

  export type Foo<T> = T;
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
import { ClassDecoratorFactory } from 'decorators';
export class Foo {}
      `,
      errors: [
        {
          column: 10,
          data: {
            action: 'defined',
            additional: '',
            varName: 'ClassDecoratorFactory',
          },
          endColumn: 31,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'ClassDecoratorFactory' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
export class Foo {}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
import { Foo, Bar } from 'foo';
function baz<Foo>(): Foo {}
baz<Bar>();
      `,
      errors: [
        {
          column: 10,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 13,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
import {  Bar } from 'foo';
function baz<Foo>(): Foo {}
baz<Bar>();
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
import { Nullable } from 'nullable';
const a: string = 'hello';
console.log(a);
      `,
      errors: [
        {
          column: 10,
          data: { action: 'defined', additional: '', varName: 'Nullable' },
          endColumn: 18,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Nullable' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
const a: string = 'hello';
console.log(a);
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
import { Nullable } from 'nullable';
import { SomeOther } from 'other';
const a: Nullable<string> = 'hello';
console.log(a);
      `,
      errors: [
        {
          column: 10,
          data: { action: 'defined', additional: '', varName: 'SomeOther' },
          endColumn: 19,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'SomeOther' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
import { Nullable } from 'nullable';
const a: Nullable<string> = 'hello';
console.log(a);
      `,
            },
          ],
        },
      ],
    },

    {
      code: `
import { Nullable } from 'nullable';
import { Another } from 'some';
class A {
  do = (a: Nullable) => {
    console.log(a);
  };
}
new A();
      `,
      errors: [
        {
          column: 10,
          data: { action: 'defined', additional: '', varName: 'Another' },
          endColumn: 17,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Another' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
import { Nullable } from 'nullable';
class A {
  do = (a: Nullable) => {
    console.log(a);
  };
}
new A();
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
import { Nullable } from 'nullable';
import { Another } from 'some';
class A {
  do(a: Nullable) {
    console.log(a);
  }
}
new A();
      `,
      errors: [
        {
          column: 10,
          data: { action: 'defined', additional: '', varName: 'Another' },
          endColumn: 17,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Another' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
import { Nullable } from 'nullable';
class A {
  do(a: Nullable) {
    console.log(a);
  }
}
new A();
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
import { Nullable } from 'nullable';
import { Another } from 'some';
class A {
  do(): Nullable {
    return null;
  }
}
new A();
      `,
      errors: [
        {
          column: 10,
          data: { action: 'defined', additional: '', varName: 'Another' },
          endColumn: 17,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Another' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
import { Nullable } from 'nullable';
class A {
  do(): Nullable {
    return null;
  }
}
new A();
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
import { Nullable } from 'nullable';
import { Another } from 'some';
export interface A {
  do(a: Nullable);
}
      `,
      errors: [
        {
          column: 10,
          data: { action: 'defined', additional: '', varName: 'Another' },
          endColumn: 17,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Another' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
import { Nullable } from 'nullable';
export interface A {
  do(a: Nullable);
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
import { Nullable } from 'nullable';
import { Another } from 'some';
export interface A {
  other: Nullable;
}
      `,
      errors: [
        {
          column: 10,
          data: { action: 'defined', additional: '', varName: 'Another' },
          endColumn: 17,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Another' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
import { Nullable } from 'nullable';
export interface A {
  other: Nullable;
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
import { Nullable } from 'nullable';
function foo(a: string) {
  console.log(a);
}
foo();
      `,
      errors: [
        {
          column: 10,
          data: { action: 'defined', additional: '', varName: 'Nullable' },
          endColumn: 18,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Nullable' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
function foo(a: string) {
  console.log(a);
}
foo();
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
import { Nullable } from 'nullable';
function foo(): string | null {
  return null;
}
foo();
      `,
      errors: [
        {
          column: 10,
          data: { action: 'defined', additional: '', varName: 'Nullable' },
          endColumn: 18,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Nullable' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
function foo(): string | null {
  return null;
}
foo();
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
import { Nullable } from 'nullable';
import { SomeOther } from 'some';
import { Another } from 'some';
class A extends Nullable {
  other: Nullable<Another>;
}
new A();
      `,
      errors: [
        {
          column: 10,
          data: { action: 'defined', additional: '', varName: 'SomeOther' },
          endColumn: 19,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'SomeOther' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
import { Nullable } from 'nullable';
import { Another } from 'some';
class A extends Nullable {
  other: Nullable<Another>;
}
new A();
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
import { Nullable } from 'nullable';
import { SomeOther } from 'some';
import { Another } from 'some';
abstract class A extends Nullable {
  other: Nullable<Another>;
}
new A();
      `,
      errors: [
        {
          column: 10,
          data: { action: 'defined', additional: '', varName: 'SomeOther' },
          endColumn: 19,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'SomeOther' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
import { Nullable } from 'nullable';
import { Another } from 'some';
abstract class A extends Nullable {
  other: Nullable<Another>;
}
new A();
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
enum FormFieldIds {
  PHONE = 'phone',
  EMAIL = 'email',
}
      `,
      errors: [
        {
          column: 6,
          data: { action: 'defined', additional: '', varName: 'FormFieldIds' },
          endColumn: 18,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'FormFieldIds' },
              messageId: 'removeUnusedVar',
              output: `
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
import test from 'test';
import baz from 'baz';
export interface Bar extends baz.test {}
      `,
      errors: [
        {
          column: 8,
          data: { action: 'defined', additional: '', varName: 'test' },
          endColumn: 12,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'test' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
import baz from 'baz';
export interface Bar extends baz.test {}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
import test from 'test';
import baz from 'baz';
export class Bar implements baz.test {}
      `,
      errors: [
        {
          column: 8,
          data: { action: 'defined', additional: '', varName: 'test' },
          endColumn: 12,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'test' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
import baz from 'baz';
export class Bar implements baz.test {}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
namespace Foo {}
      `,
      errors: [
        {
          column: 11,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 14,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
namespace Foo {
  export const Foo = 1;
}
      `,
      errors: [
        {
          column: 11,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 14,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
namespace Foo {
  const Foo = 1;
  console.log(Foo);
}
      `,
      errors: [
        {
          column: 11,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 14,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
namespace Foo {
  export const Bar = 1;
  console.log(Foo.Bar);
}
      `,
      errors: [
        {
          column: 11,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 14,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
namespace Foo {
  export namespace Foo {
    export const Bar = 1;
    console.log(Foo.Bar);
  }
}
      `,
      errors: [
        {
          column: 11,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 14,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
export namespace Foo {
  namespace Foo {
    export const Bar = 1;
    console.log(Foo.Bar);
  }
}
      `,
      errors: [
        {
          column: 13,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 16,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
export namespace Foo {
}
      `,
            },
          ],
        },
      ],
    },
    // self-referencing types
    {
      code: `
interface Foo {
  bar: string;
  baz: Foo['bar'];
}
      `,
      errors: [
        {
          column: 11,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 14,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
type Foo = Array<Foo>;
      `,
      errors: [
        {
          column: 6,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 9,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
      `,
            },
          ],
        },
      ],
    },
    // https://github.com/typescript-eslint/typescript-eslint/issues/2455
    {
      code: `
import React from 'react';
import { Fragment } from 'react';

export const ComponentFoo = () => {
  return <div>Foo Foo</div>;
};
      `,
      errors: [
        {
          column: 10,
          data: { action: 'defined', additional: '', varName: 'Fragment' },
          endColumn: 18,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Fragment' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
import React from 'react';

export const ComponentFoo = () => {
  return <div>Foo Foo</div>;
};
      `,
            },
          ],
        },
      ],
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
    {
      code: `
import React from 'react';
import { h } from 'some-other-jsx-lib';

export const ComponentFoo = () => {
  return <div>Foo Foo</div>;
};
      `,
      errors: [
        {
          column: 8,
          data: { action: 'defined', additional: '', varName: 'React' },
          endColumn: 13,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'React' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
import { h } from 'some-other-jsx-lib';

export const ComponentFoo = () => {
  return <div>Foo Foo</div>;
};
      `,
            },
          ],
        },
      ],
      languageOptions: {
        parserOptions: { ecmaFeatures: { jsx: true }, jsxPragma: 'h' },
      },
    },
    // https://github.com/typescript-eslint/typescript-eslint/issues/3303
    {
      code: `
import React from 'react';

export const ComponentFoo = () => {
  return <div>Foo Foo</div>;
};
      `,
      errors: [
        {
          column: 8,
          data: { action: 'defined', additional: '', varName: 'React' },
          endColumn: 13,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'React' },
              messageId: 'removeUnusedImportDeclaration',
              output: `

export const ComponentFoo = () => {
  return <div>Foo Foo</div>;
};
      `,
            },
          ],
        },
      ],
      languageOptions: {
        parserOptions: { ecmaFeatures: { jsx: true }, jsxPragma: null },
      },
    },
    {
      code: `
/** @jsxImportSource preact */
import React from 'react';

export const ComponentFoo = () => {
  return <div>Foo Foo</div>;
};
      `,
      errors: [
        {
          column: 8,
          data: { action: 'defined', additional: '', varName: 'React' },
          endColumn: 13,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'React' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
/** @jsxImportSource preact */

export const ComponentFoo = () => {
  return <div>Foo Foo</div>;
};
      `,
            },
          ],
        },
      ],
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
    {
      code: `
declare module 'foo' {
  type Test = any;
  const x = 1;
  export = x;
}
      `,
      errors: [
        {
          column: 8,
          data: { action: 'defined', additional: '', varName: 'Test' },
          endColumn: 12,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Test' },
              messageId: 'removeUnusedVar',
              output: `
declare module 'foo' {
  const x = 1;
  export = x;
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
// not declared
export namespace Foo {
  namespace Bar {
    export namespace Baz {
      export namespace Bam {
        export const x = 1;
      }
    }
  }
}
      `,
      errors: [
        {
          column: 13,
          data: { action: 'defined', additional: '', varName: 'Bar' },
          endColumn: 16,
          endLine: 4,
          line: 4,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Bar' },
              messageId: 'removeUnusedVar',
              output: `
// not declared
export namespace Foo {
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
// not declared
export namespace Foo {
  export namespace Bar {
    namespace Baz {
      export namespace Bam {
        export const x = 1;
      }
    }
  }
}
      `,
      errors: [
        {
          column: 15,
          data: { action: 'defined', additional: '', varName: 'Baz' },
          endColumn: 18,
          endLine: 5,
          line: 5,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Baz' },
              messageId: 'removeUnusedVar',
              output: `
// not declared
export namespace Foo {
  export namespace Bar {
  }
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
// not declared
export namespace Foo {
  export namespace Bar {
    export namespace Baz {
      namespace Bam {
        export const x = 1;
      }
    }
  }
}
      `,
      errors: [
        {
          column: 17,
          data: { action: 'defined', additional: '', varName: 'Bam' },
          endColumn: 20,
          endLine: 6,
          line: 6,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Bam' },
              messageId: 'removeUnusedVar',
              output: `
// not declared
export namespace Foo {
  export namespace Bar {
    export namespace Baz {
    }
  }
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
// not declared
export namespace Foo {
  export namespace Bar {
    export namespace Baz {
      export namespace Bam {
        const x = 1;
      }
    }
  }
}
      `,
      errors: [
        {
          column: 15,
          data: { action: 'assigned a value', additional: '', varName: 'x' },
          endColumn: 16,
          endLine: 7,
          line: 7,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'x' },
              messageId: 'removeUnusedVar',
              output: `
// not declared
export namespace Foo {
  export namespace Bar {
    export namespace Baz {
      export namespace Bam {
      }
    }
  }
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
interface Foo {
  a: string;
}
interface Foo {
  b: Foo;
}
      `,
      errors: [
        {
          column: 11,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 14,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
        },
      ],
    },
    {
      code: `
let x = null;
x = foo(x);
      `,
      errors: [
        {
          column: 1,
          data: { action: 'assigned a value', additional: '', varName: 'x' },
          endColumn: 2,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
        },
      ],
    },
    {
      code: `
interface Foo {
  bar: string;
}
const Foo = 'bar';
      `,
      errors: [
        {
          column: 7,
          data: { action: 'assigned a value', additional: '', varName: 'Foo' },
          endColumn: 10,
          endLine: 5,
          line: 5,
          messageId: 'unusedVar',
        },
      ],
    },
    {
      code: `
let foo = 1;
foo += 1;
      `,
      errors: [
        {
          column: 1,
          data: { action: 'assigned a value', additional: '', varName: 'foo' },
          endColumn: 4,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
        },
      ],
    },
    {
      code: `
interface Foo {
  bar: string;
}
type Bar = 1;
export = Bar;
      `,
      errors: [
        {
          column: 11,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 14,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
type Bar = 1;
export = Bar;
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
interface Foo {
  bar: string;
}
type Bar = 1;
export = Foo;
      `,
      errors: [
        {
          column: 6,
          data: { action: 'defined', additional: '', varName: 'Bar' },
          endColumn: 9,
          endLine: 5,
          line: 5,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Bar' },
              messageId: 'removeUnusedVar',
              output: `
interface Foo {
  bar: string;
}
export = Foo;
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
namespace Foo {
  export const foo = 1;
}
export namespace Bar {
  import TheFoo = Foo;
}
      `,
      errors: [
        {
          column: 10,
          data: { action: 'defined', additional: '', varName: 'TheFoo' },
          endColumn: 16,
          endLine: 6,
          line: 6,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'TheFoo' },
              messageId: 'removeUnusedImportDeclaration',
              output: `
namespace Foo {
  export const foo = 1;
}
export namespace Bar {
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
const foo: number = 1;
      `,
      errors: [
        {
          column: 7,
          data: { action: 'assigned a value', additional: '', varName: 'foo' },
          endColumn: 10,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
enum Foo {
  A = 1,
  B = Foo.A,
}
      `,
      errors: [
        {
          column: 6,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 9,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
      `,
            },
          ],
        },
      ],
    },

    // reportUsedIgnorePattern
    {
      code: `
type _Foo = 1;
export const x: _Foo = 1;
      `,
      errors: [
        {
          column: 6,
          data: {
            additional: '. Used vars must not match /^_/u',
            varName: '_Foo',
          },
          endColumn: 10,
          endLine: 2,
          line: 2,
          messageId: 'usedIgnoredVar',
        },
      ],
      options: [{ reportUsedIgnorePattern: true, varsIgnorePattern: '^_' }],
    },
    {
      code: `
interface _Foo {}
export const x: _Foo = 1;
      `,
      errors: [
        {
          column: 11,
          data: {
            additional: '. Used vars must not match /^_/u',
            varName: '_Foo',
          },
          endColumn: 15,
          endLine: 2,
          line: 2,
          messageId: 'usedIgnoredVar',
        },
      ],
      options: [{ reportUsedIgnorePattern: true, varsIgnorePattern: '^_' }],
    },
    {
      code: `
import _foo from 'foo';
export const x = _foo;
      `,
      errors: [
        {
          column: 8,
          data: {
            additional: '. Used vars must not match /^_/u',
            varName: '_foo',
          },
          endColumn: 12,
          endLine: 2,
          line: 2,
          messageId: 'usedIgnoredVar',
        },
      ],
      options: [{ reportUsedIgnorePattern: true, varsIgnorePattern: '^_' }],
    },
    {
      code: `
import { _foo, bar } from 'foo';
_foo();
      `,
      errors: [
        {
          column: 10,
          data: {
            additional: '. Used vars must not match /^_/u',
            varName: '_foo',
          },
          endColumn: 14,
          endLine: 2,
          line: 2,
          messageId: 'usedIgnoredVar',
        },
        {
          column: 16,
          data: {
            action: 'defined',
            additional: '. Allowed unused vars must match /^_/u',
            varName: 'bar',
          },
          endColumn: 19,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'bar' },
              messageId: 'removeUnusedVar',
              output: `
import { _foo } from 'foo';
_foo();
      `,
            },
          ],
        },
      ],
      options: [{ reportUsedIgnorePattern: true, varsIgnorePattern: '^_' }],
    },
    {
      code: `
enum _Foo {
  A = 1,
}
export const x = _Foo.A;
      `,
      errors: [
        {
          column: 6,
          data: {
            additional: '. Used vars must not match /^_/u',
            varName: '_Foo',
          },
          endColumn: 10,
          endLine: 2,
          line: 2,
          messageId: 'usedIgnoredVar',
        },
      ],
      options: [{ reportUsedIgnorePattern: true, varsIgnorePattern: '^_' }],
    },
    {
      code: `
namespace _Foo {}
export const x = _Foo;
      `,
      errors: [
        {
          column: 11,
          data: {
            additional: '. Used vars must not match /^_/u',
            varName: '_Foo',
          },
          endColumn: 15,
          endLine: 2,
          line: 2,
          messageId: 'usedIgnoredVar',
        },
      ],
      options: [{ reportUsedIgnorePattern: true, varsIgnorePattern: '^_' }],
    },
    {
      code: `
const foo: number = 1;

export type Foo = typeof foo;
      `,
      errors: [
        {
          column: 7,
          data: { action: 'assigned a value', additional: '', varName: 'foo' },
          endColumn: 10,
          endLine: 2,
          line: 2,
          messageId: 'usedOnlyAsType',
        },
      ],
    },
    {
      code: `
const A = 0;
export type A = typeof A;
      `,
      errors: [
        {
          column: 7,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'A',
          },
          endColumn: 8,
          endLine: 2,
          line: 2,
          messageId: 'usedOnlyAsType',
        },
      ],
    },
    {
      code: `
const A = {};

type B = typeof A;

export interface A extends B {}
      `,
      errors: [
        {
          column: 7,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'A',
          },
          endColumn: 8,
          endLine: 2,
          line: 2,
          messageId: 'usedOnlyAsType',
        },
      ],
    },
    {
      code: `
interface LocalName {}
const LocalName = 0;
export type UsesLocalName = LocalName;
      `,
      errors: [
        {
          column: 7,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'LocalName',
          },
          endColumn: 16,
          endLine: 3,
          line: 3,
          messageId: 'usedOnlyAsType',
        },
      ],
    },
    {
      code: `
const Foo = 1;
interface Foo {}
export type UsesFoo = Foo;
      `,
      errors: [
        {
          column: 7,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'Foo',
          },
          endColumn: 10,
          endLine: 2,
          line: 2,
          messageId: 'usedOnlyAsType',
        },
      ],
    },
    {
      code: `
declare const foo: number;

export type Foo = typeof foo;
      `,
      errors: [
        {
          column: 15,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 18,
          endLine: 2,
          line: 2,
          messageId: 'usedOnlyAsType',
        },
      ],
    },
    {
      code: `
const foo: number = 1;

export type Foo = typeof foo | string;
      `,
      errors: [
        {
          column: 7,
          data: { action: 'assigned a value', additional: '', varName: 'foo' },
          endColumn: 10,
          endLine: 2,
          line: 2,
          messageId: 'usedOnlyAsType',
        },
      ],
    },
    {
      code: `
const foo: number = 1;

export type Foo = (typeof foo | string) & { __brand: 'foo' };
      `,
      errors: [
        {
          column: 7,
          data: { action: 'assigned a value', additional: '', varName: 'foo' },
          endColumn: 10,
          endLine: 2,
          line: 2,
          messageId: 'usedOnlyAsType',
        },
      ],
    },
    {
      code: `
const foo = {
  bar: {
    baz: 123,
  },
};

export type Bar = typeof foo.bar;
      `,
      errors: [
        {
          column: 7,
          data: { action: 'assigned a value', additional: '', varName: 'foo' },
          endColumn: 10,
          endLine: 2,
          line: 2,
          messageId: 'usedOnlyAsType',
        },
      ],
    },
    {
      code: `
const foo = {
  bar: {
    baz: 123,
  },
};

export type Bar = (typeof foo)['bar'];
      `,
      errors: [
        {
          column: 7,
          data: { action: 'assigned a value', additional: '', varName: 'foo' },
          endColumn: 10,
          endLine: 2,
          line: 2,
          messageId: 'usedOnlyAsType',
        },
      ],
    },
    {
      code: `
const command = (): ParameterDecorator => {
  return () => {};
};

export class Foo {
  bar(@command() command: string) {}
}
      `,
      errors: [
        {
          column: 18,
          data: { action: 'defined', additional: '', varName: 'command' },
          endColumn: 25,
          endLine: 7,
          line: 7,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'command' },
              messageId: 'removeUnusedVar',
              output: `
const command = (): ParameterDecorator => {
  return () => {};
};

export class Foo {
  bar() {}
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
declare const deco: () => ParameterDecorator;

export class Foo {
  bar(@deco() deco, @deco() param) {}
}
      `,
      errors: [
        {
          column: 15,
          data: { action: 'defined', additional: '', varName: 'deco' },
          endColumn: 19,
          endLine: 5,
          line: 5,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'deco' },
              messageId: 'removeUnusedVar',
              output: `
declare const deco: () => ParameterDecorator;

export class Foo {
  bar( @deco() param) {}
}
      `,
            },
          ],
        },
        {
          column: 29,
          data: { action: 'defined', additional: '', varName: 'param' },
          endColumn: 34,
          endLine: 5,
          line: 5,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'param' },
              messageId: 'removeUnusedVar',
              output: `
declare const deco: () => ParameterDecorator;

export class Foo {
  bar(@deco() deco) {}
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
export namespace Foo {
  const foo: 1234;
  export {};
}
      `,
      errors: [
        {
          column: 9,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 12,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
export namespace Foo {
  export {};
}
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
const foo: 1234;
export {};
      `,
      errors: [
        {
          column: 7,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 10,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
export {};
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
declare module 'foo' {
  const foo: 1234;
  export {};
}
      `,
      errors: [
        {
          column: 9,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 12,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
declare module 'foo' {
  export {};
}
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
export namespace Foo {
  const foo: 1234;
  const bar: 4567;

  export { bar };
}
      `,
      errors: [
        {
          column: 9,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 12,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
export namespace Foo {
  const bar: 4567;

  export { bar };
}
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
const foo: 1234;
const bar: 4567;

export { bar };
      `,
      errors: [
        {
          column: 7,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 10,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
const bar: 4567;

export { bar };
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
declare module 'foo' {
  const foo: 1234;
  const bar: 4567;

  export { bar };
}
      `,
      errors: [
        {
          column: 9,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 12,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
declare module 'foo' {
  const bar: 4567;

  export { bar };
}
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
export namespace Foo {
  const foo: 1234;
  const bar: 4567;
  export const bazz: 4567;

  export { bar };
}
      `,
      errors: [
        {
          column: 9,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 12,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
export namespace Foo {
  const bar: 4567;
  export const bazz: 4567;

  export { bar };
}
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
const foo: 1234;
const bar: 4567;
export const bazz: 4567;

export { bar };
      `,
      errors: [
        {
          column: 7,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 10,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
const bar: 4567;
export const bazz: 4567;

export { bar };
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
declare module 'foo' {
  const foo: 1234;
  const bar: 4567;
  export const bazz: 4567;

  export { bar };
}
      `,
      errors: [
        {
          column: 9,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 12,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
declare module 'foo' {
  const bar: 4567;
  export const bazz: 4567;

  export { bar };
}
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
export namespace Foo {
  const foo: string;
  const bar: number;

  export default bar;
}
      `,
      errors: [
        {
          column: 9,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 12,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
export namespace Foo {
  const bar: number;

  export default bar;
}
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
const foo: string;
const bar: number;

export default bar;
      `,
      errors: [
        {
          column: 7,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 10,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
const bar: number;

export default bar;
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
declare module 'foo' {
  const foo: string;
  const bar: number;

  export default bar;
}
      `,
      errors: [
        {
          column: 9,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 12,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
declare module 'foo' {
  const bar: number;

  export default bar;
}
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
export namespace Foo {
  const foo: string;
  const bar: number;
  export const bazz: number;

  export default bar;
}
      `,
      errors: [
        {
          column: 9,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 12,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
export namespace Foo {
  const bar: number;
  export const bazz: number;

  export default bar;
}
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
const foo: string;
const bar: number;
export const bazz: number;

export default bar;
      `,
      errors: [
        {
          column: 7,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 10,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
const bar: number;
export const bazz: number;

export default bar;
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
declare module 'foo' {
  const foo: string;
  const bar: number;
  export const bazz: number;

  export default bar;
}
      `,
      errors: [
        {
          column: 9,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 12,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
declare module 'foo' {
  const bar: number;
  export const bazz: number;

  export default bar;
}
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
export namespace Foo {
  const foo: string;
  export const bar: number;

  export * from '...';
}
      `,
      errors: [
        {
          column: 9,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 12,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
export namespace Foo {
  export const bar: number;

  export * from '...';
}
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
const foo: string;
export const bar: number;

export * from '...';
      `,
      errors: [
        {
          column: 7,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 10,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
export const bar: number;

export * from '...';
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
declare module 'foo' {
  const foo: string;
  export const bar: number;

  export * from '...';
}
      `,
      errors: [
        {
          column: 9,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 12,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
declare module 'foo' {
  export const bar: number;

  export * from '...';
}
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
namespace Foo {
  type Foo = 1;
  type Bar = 1;

  export = Bar;
}
      `,
      errors: [
        {
          column: 8,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 11,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
namespace Foo {
  type Bar = 1;

  export = Bar;
}
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
type Foo = 1;
type Bar = 1;

export = Bar;
      `,
      errors: [
        {
          column: 6,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 9,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
type Bar = 1;

export = Bar;
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
declare module 'foo' {
  type Foo = 1;
  type Bar = 1;

  export = Bar;
}
      `,
      errors: [
        {
          column: 8,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 11,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
declare module 'foo' {
  type Bar = 1;

  export = Bar;
}
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
declare module 'foo' {
  type Test = 1;
  export {};
}
      `,
      errors: [
        {
          column: 8,
          data: { action: 'defined', additional: '', varName: 'Test' },
          endColumn: 12,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Test' },
              messageId: 'removeUnusedVar',
              output: `
declare module 'foo' {
  export {};
}
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
export declare namespace Foo {
  namespace Bar {
    namespace Baz {
      namespace Bam {
        const x = 1;
      }

      export {};
    }
  }
}
      `,
      errors: [
        {
          column: 17,
          data: { action: 'defined', additional: '', varName: 'Bam' },
          endColumn: 20,
          endLine: 5,
          line: 5,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Bam' },
              messageId: 'removeUnusedVar',
              output: `
export declare namespace Foo {
  namespace Bar {
    namespace Baz {

      export {};
    }
  }
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
declare module 'foo' {
  namespace Bar {
    namespace Baz {
      namespace Bam {
        const x = 1;
      }

      export {};
    }
  }
}
      `,
      errors: [
        {
          column: 17,
          data: { action: 'defined', additional: '', varName: 'Bam' },
          endColumn: 20,
          endLine: 5,
          line: 5,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Bam' },
              messageId: 'removeUnusedVar',
              output: `
declare module 'foo' {
  namespace Bar {
    namespace Baz {

      export {};
    }
  }
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
declare enum Foo {}
export {};
      `,
      errors: [
        {
          column: 14,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 17,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
export {};
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
declare class Bar {}

export {};
      `,
      errors: [
        {
          column: 15,
          data: { action: 'defined', additional: '', varName: 'Bar' },
          endColumn: 18,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Bar' },
              messageId: 'removeUnusedVar',
              output: `

export {};
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
class Foo {}

export {};
      `,
      errors: [
        {
          column: 7,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 10,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `

export {};
      `,
            },
          ],
        },
      ],
      filename: 'foo.d.ts',
    },
    {
      code: `
using resource = getResource();
      `,
      // `using` declarations require TS 5.2
      dependencyConstraints: { typescript: '5.2' },
      errors: [
        {
          column: 7,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'resource',
          },
          endColumn: 15,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'resource' },
              messageId: 'removeUnusedVar',
              output: `
      `,
            },
          ],
        },
      ],
      languageOptions: {
        parserOptions: {
          ecmaVersion: 2026,
        },
      },
    },
    {
      code: `
await using resource = getResource();
      `,
      // `using` declarations require TS 5.2
      dependencyConstraints: { typescript: '5.2' },
      errors: [
        {
          column: 13,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'resource',
          },
          endColumn: 21,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'resource' },
              messageId: 'removeUnusedVar',
              output: `
      `,
            },
          ],
        },
      ],
      languageOptions: {
        parserOptions: {
          ecmaVersion: 2026,
        },
      },
    },
    {
      code: `
export const myTypeGuard2 = (data2: unknown): typeof data2 => {
  return true;
};
      `,
      errors: [
        {
          column: 30,
          data: { action: 'defined', additional: '', varName: 'data2' },
          endColumn: 35,
          endLine: 2,
          line: 2,
          messageId: 'usedOnlyAsType',
        },
      ],
    },
    {
      code: `
export const myTypeGuard = (data: unknown): data is string => {
  return true;
};
      `,
      errors: [
        {
          column: 29,
          data: { action: 'defined', additional: '', varName: 'data' },
          endColumn: 33,
          endLine: 2,
          line: 2,
          messageId: 'usedOnlyAsType',
        },
      ],
    },
    {
      code: `
export function g(a: string, b: unknown, c: string): b is true {
  return true;
}
      `,
      errors: [
        {
          column: 19,
          data: {
            action: 'defined',
            additional: '',
            varName: 'a',
          },
          endColumn: 20,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'a' },
              messageId: 'removeUnusedVar',
              output: `
export function g( b: unknown, c: string): b is true {
  return true;
}
      `,
            },
          ],
        },
        {
          column: 30,
          data: {
            action: 'defined',
            additional: '',
            varName: 'b',
          },
          endColumn: 31,
          endLine: 2,
          line: 2,
          messageId: 'usedOnlyAsType',
        },
        {
          column: 42,
          data: {
            action: 'defined',
            additional: '',
            varName: 'c',
          },
          endColumn: 43,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'c' },
              messageId: 'removeUnusedVar',
              output: `
export function g(a: string, b: unknown): b is true {
  return true;
}
      `,
            },
          ],
        },
      ],
      options: [{ args: 'after-used' }],
    },
    {
      code: `
export function g(a: string, b: any, c: string): typeof b {
  return undefined as any;
}
      `,
      errors: [
        {
          column: 19,
          data: {
            action: 'defined',
            additional: '',
            varName: 'a',
          },
          endColumn: 20,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'a' },
              messageId: 'removeUnusedVar',
              output: `
export function g( b: any, c: string): typeof b {
  return undefined as any;
}
      `,
            },
          ],
        },
        {
          column: 30,
          data: {
            action: 'defined',
            additional: '',
            varName: 'b',
          },
          endColumn: 31,
          endLine: 2,
          line: 2,
          messageId: 'usedOnlyAsType',
        },
        {
          column: 38,
          data: {
            action: 'defined',
            additional: '',
            varName: 'c',
          },
          endColumn: 39,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'c' },
              messageId: 'removeUnusedVar',
              output: `
export function g(a: string, b: any): typeof b {
  return undefined as any;
}
      `,
            },
          ],
        },
      ],
      options: [{ args: 'after-used' }],
    },
    {
      code: `
export function g(a: string, b: unknown, c: string): asserts b {}
      `,
      errors: [
        {
          column: 19,
          data: {
            action: 'defined',
            additional: '',
            varName: 'a',
          },
          endColumn: 20,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'a' },
              messageId: 'removeUnusedVar',
              output: `
export function g( b: unknown, c: string): asserts b {}
      `,
            },
          ],
        },
        {
          column: 30,
          data: {
            action: 'defined',
            additional: '',
            varName: 'b',
          },
          endColumn: 31,
          endLine: 2,
          line: 2,
          messageId: 'usedOnlyAsType',
        },
        {
          column: 42,
          data: {
            action: 'defined',
            additional: '',
            varName: 'c',
          },
          endColumn: 43,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'c' },
              messageId: 'removeUnusedVar',
              output: `
export function g(a: string, b: unknown): asserts b {}
      `,
            },
          ],
        },
      ],
      options: [{ args: 'after-used' }],
    },
    {
      code: `
export function g(a: string, b: unknown, c: string) {
  var b;
  type b = string;
  return '' as b;
}
      `,
      errors: [
        {
          column: 19,
          data: {
            action: 'defined',
            additional: '',
            varName: 'a',
          },
          endColumn: 20,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'a' },
              messageId: 'removeUnusedVar',
              output: `
export function g( b: unknown, c: string) {
  var b;
  type b = string;
  return '' as b;
}
      `,
            },
          ],
        },
        {
          column: 30,
          data: {
            action: 'defined',
            additional: '',
            varName: 'b',
          },
          endColumn: 31,
          endLine: 2,
          line: 2,
          messageId: 'usedOnlyAsType',
        },
        {
          column: 42,
          data: {
            action: 'defined',
            additional: '',
            varName: 'c',
          },
          endColumn: 43,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'c' },
              messageId: 'removeUnusedVar',
              output: `
export function g(a: string, b: unknown) {
  var b;
  type b = string;
  return '' as b;
}
      `,
            },
          ],
        },
      ],
      options: [{ args: 'after-used' }],
    },
    {
      code: `
type Foo = string;
      `,
      errors: [
        {
          column: 6,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 9,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
// leading comment
interface Foo {
  // inner comment
  bar: string;
}
      `,
      errors: [
        {
          column: 11,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 14,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
// leading comment
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
declare interface Foo {}
      `,
      errors: [
        {
          column: 19,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 22,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
export type Foo<T> = string;
      `,
      errors: [
        {
          column: 17,
          data: { action: 'defined', additional: '', varName: 'T' },
          endColumn: 18,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [],
        },
      ],
    },
    {
      code: `
declare function foo(): void;
      `,
      errors: [
        {
          column: 18,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 21,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
declare const Deco: ClassDecorator;
@Deco
class Foo {}
      `,
      errors: [
        {
          column: 7,
          data: { action: 'defined', additional: '', varName: 'Foo' },
          endColumn: 10,
          endLine: 4,
          line: 4,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'Foo' },
              messageId: 'removeUnusedVar',
              output: `
declare const Deco: ClassDecorator;
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
let foo!: number;
      `,
      errors: [
        {
          column: 5,
          data: { action: 'defined', additional: '', varName: 'foo' },
          endColumn: 8,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'foo' },
              messageId: 'removeUnusedVar',
              output: `
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
export class C {
  static {
    const unused = 1;
  }
}
      `,
      errors: [
        {
          column: 11,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'unused',
          },
          endColumn: 17,
          endLine: 4,
          line: 4,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'unused' },
              messageId: 'removeUnusedVar',
              output: `
export class C {
  static {
  }
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
export function f(x: number) {
  switch (x) {
    case 1:
      const unused = 1;
      break;
  }
}
      `,
      errors: [
        {
          column: 13,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'unused',
          },
          endColumn: 19,
          endLine: 5,
          line: 5,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'unused' },
              messageId: 'removeUnusedVar',
              output: `
export function f(x: number) {
  switch (x) {
    case 1:
      break;
  }
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
if (Math.random()) var unused = 1;
      `,
      errors: [
        {
          column: 24,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'unused',
          },
          endColumn: 30,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'unused' },
              messageId: 'removeUnusedVar',
              output: `
if (Math.random()) ;
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
while (Math.random()) var unused = 1;
      `,
      errors: [
        {
          column: 27,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'unused',
          },
          endColumn: 33,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'unused' },
              messageId: 'removeUnusedVar',
              output: `
while (Math.random()) ;
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
label: var unused = 1;
      `,
      errors: [
        {
          column: 12,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'unused',
          },
          endColumn: 18,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [],
        },
      ],
    },
    {
      code: `
if (Math.random()) function unused() {}
      `,
      errors: [
        {
          column: 29,
          data: { action: 'defined', additional: '', varName: 'unused' },
          endColumn: 35,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [],
        },
      ],
      languageOptions: { parserOptions: { sourceType: 'script' } },
    },
    {
      code: noFormat`
const unused = 1;
'use strict';
      `,
      errors: [
        {
          column: 7,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'unused',
          },
          endColumn: 13,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [],
        },
      ],
    },
    {
      code: noFormat`
foo()
const unused = 1;
[1].forEach(console.log);
      `,
      errors: [
        {
          column: 7,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'unused',
          },
          endColumn: 13,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [],
        },
      ],
    },
    {
      code: noFormat`
const used = {}
const unused = 1;
console.log(used);
      `,
      errors: [
        {
          column: 7,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'unused',
          },
          endColumn: 13,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [],
        },
      ],
    },
    {
      code: `
class Used {}
const unused = 1;
console.log(Used);
      `,
      errors: [
        {
          column: 7,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'unused',
          },
          endColumn: 13,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'unused' },
              messageId: 'removeUnusedVar',
              output: `
class Used {}
console.log(Used);
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
enum Used {
  A,
}
const unused = 1;
console.log(Used);
      `,
      errors: [
        {
          column: 7,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'unused',
          },
          endColumn: 13,
          endLine: 5,
          line: 5,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'unused' },
              messageId: 'removeUnusedVar',
              output: `
enum Used {
  A,
}
console.log(Used);
      `,
            },
          ],
        },
      ],
    },
    {
      code: noFormat`
const used = 1, unused = 2
console.log(used);
      `,
      errors: [
        {
          column: 17,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'unused',
          },
          endColumn: 23,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [],
        },
      ],
    },
    {
      code: noFormat`
const used = 1, unused = 2;
[1].forEach(console.log);
console.log(used);
      `,
      errors: [
        {
          column: 17,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'unused',
          },
          endColumn: 23,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'unused' },
              messageId: 'removeUnusedVar',
              output: `
const used = 1;
[1].forEach(console.log);
console.log(used);
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
const { ...rest } = { a: 1 };
      `,
      errors: [
        {
          column: 12,
          data: { action: 'assigned a value', additional: '', varName: 'rest' },
          endColumn: 16,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'rest' },
              messageId: 'removeUnusedVar',
              output: `
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
const { a, ...rest } = { a: 1, b: 2 };
console.log(a);
      `,
      errors: [
        {
          column: 15,
          data: { action: 'assigned a value', additional: '', varName: 'rest' },
          endColumn: 19,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'rest' },
              messageId: 'removeUnusedVar',
              output: `
const { a } = { a: 1, b: 2 };
console.log(a);
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
const { a, b }: { a: number; b: string } = { a: 1, b: 'x' };
console.log(b);
      `,
      errors: [
        {
          column: 9,
          data: { action: 'assigned a value', additional: '', varName: 'a' },
          endColumn: 10,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'a' },
              messageId: 'removeUnusedVar',
              output: `
const {  b }: { a: number; b: string } = { a: 1, b: 'x' };
console.log(b);
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
const [a, b]: [number, string] = [1, 'x'];
console.log(a);
      `,
      errors: [
        {
          column: 11,
          data: { action: 'assigned a value', additional: '', varName: 'b' },
          endColumn: 12,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'b' },
              messageId: 'removeUnusedVar',
              output: `
const [a]: [number, string] = [1, 'x'];
console.log(a);
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
const [a, b]: [number, string] = [1, 'x'];
console.log(b);
      `,
      errors: [
        {
          column: 8,
          data: { action: 'assigned a value', additional: '', varName: 'a' },
          endColumn: 9,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'a' },
              messageId: 'removeUnusedVar',
              output: `
const [, b]: [number, string] = [1, 'x'];
console.log(b);
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
try {
  doSomething();
} catch ({ a, b }) {
  console.log(b);
}
      `,
      errors: [
        {
          column: 12,
          data: { action: 'defined', additional: '', varName: 'a' },
          endColumn: 13,
          endLine: 4,
          line: 4,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'a' },
              messageId: 'removeUnusedVar',
              output: `
try {
  doSomething();
} catch ({  b }) {
  console.log(b);
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
try {
  doSomething();
} catch ({ a }) {}
      `,
      errors: [
        {
          column: 12,
          data: { action: 'defined', additional: '', varName: 'a' },
          endColumn: 13,
          endLine: 4,
          line: 4,
          messageId: 'unusedVar',
          suggestions: [],
        },
      ],
    },
    {
      code: `
for (const [a, b] of [[1, 2]]) {
  console.log(b);
}
      `,
      errors: [
        {
          column: 13,
          data: { action: 'assigned a value', additional: '', varName: 'a' },
          endColumn: 14,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'a' },
              messageId: 'removeUnusedVar',
              output: `
for (const [, b] of [[1, 2]]) {
  console.log(b);
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
for (const [a] of [[1]]) {
}
      `,
      errors: [
        {
          column: 13,
          data: { action: 'assigned a value', additional: '', varName: 'a' },
          endColumn: 14,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [],
        },
      ],
    },
    {
      code: noFormat`
export function f(a: number,) {}
      `,
      errors: [
        {
          column: 19,
          data: { action: 'defined', additional: '', varName: 'a' },
          endColumn: 20,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'a' },
              messageId: 'removeUnusedVar',
              output: `
export function f() {}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
export function f(a: number, ...rest: string[]) {
  return a;
}
      `,
      errors: [
        {
          column: 33,
          data: { action: 'defined', additional: '', varName: 'rest' },
          endColumn: 37,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'rest' },
              messageId: 'removeUnusedVar',
              output: `
export function f(a: number) {
  return a;
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
export function f(this: object, a: number) {
  return this;
}
      `,
      errors: [
        {
          column: 33,
          data: { action: 'defined', additional: '', varName: 'a' },
          endColumn: 34,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'a' },
              messageId: 'removeUnusedVar',
              output: `
export function f(this: object) {
  return this;
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
export function f({ a }: { a: number } = { a: 1 }) {}
      `,
      errors: [
        {
          column: 21,
          data: { action: 'assigned a value', additional: '', varName: 'a' },
          endColumn: 22,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'a' },
              messageId: 'removeUnusedVar',
              output: `
export function f() {}
      `,
            },
          ],
        },
      ],
    },
    {
      code: noFormat`
export const f = (a => {});
      `,
      errors: [
        {
          column: 19,
          data: { action: 'defined', additional: '', varName: 'a' },
          endColumn: 20,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'a' },
              messageId: 'removeUnusedVar',
              output: `
export const f = (() => {});
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
foo(1, a => {});
      `,
      errors: [
        {
          column: 8,
          data: { action: 'defined', additional: '', varName: 'a' },
          endColumn: 9,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'a' },
              messageId: 'removeUnusedVar',
              output: `
foo(1, () => {});
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
declare const Deco: ParameterDecorator;
export class C {
  m(@Deco a: number) {}
}
      `,
      errors: [
        {
          column: 11,
          data: { action: 'defined', additional: '', varName: 'a' },
          endColumn: 12,
          endLine: 4,
          line: 4,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'a' },
              messageId: 'removeUnusedVar',
              output: `
declare const Deco: ParameterDecorator;
export class C {
  m() {}
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
declare const Deco: ParameterDecorator;
export class C {
  m(used: string, @Deco a: number) {
    return used;
  }
}
      `,
      errors: [
        {
          column: 25,
          data: { action: 'defined', additional: '', varName: 'a' },
          endColumn: 26,
          endLine: 4,
          line: 4,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'a' },
              messageId: 'removeUnusedVar',
              output: `
declare const Deco: ParameterDecorator;
export class C {
  m(used: string) {
    return used;
  }
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
declare const Deco: ParameterDecorator;
export class C {
  m(@Deco ...rest: number[]) {}
}
      `,
      errors: [
        {
          column: 14,
          data: { action: 'defined', additional: '', varName: 'rest' },
          endColumn: 18,
          endLine: 4,
          line: 4,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'rest' },
              messageId: 'removeUnusedVar',
              output: `
declare const Deco: ParameterDecorator;
export class C {
  m() {}
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
const used = 1,
  /* keep */ unused = 2;
console.log(used);
      `,
      errors: [
        {
          column: 14,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'unused',
          },
          endColumn: 20,
          endLine: 3,
          line: 3,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'unused' },
              messageId: 'removeUnusedVar',
              output: `
const used = 1
  /* keep */ ;
console.log(used);
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
const {
  used,
  /* keep */
  unused,
} = { unused: 2, used: 1 };
console.log(used);
      `,
      errors: [
        {
          column: 3,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'unused',
          },
          endColumn: 9,
          endLine: 5,
          line: 5,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'unused' },
              messageId: 'removeUnusedVar',
              output: `
const {
  used
  /* keep */
  ,
} = { unused: 2, used: 1 };
console.log(used);
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
const [used, /* keep */ unused] = [1, 2];
console.log(used);
      `,
      errors: [
        {
          column: 25,
          data: {
            action: 'assigned a value',
            additional: '',
            varName: 'unused',
          },
          endColumn: 31,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'unused' },
              messageId: 'removeUnusedVar',
              output: `
const [used /* keep */ ] = [1, 2];
console.log(used);
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
export function f(used: number, /* keep */ unused: string) {
  return used;
}
      `,
      errors: [
        {
          column: 44,
          data: { action: 'defined', additional: '', varName: 'unused' },
          endColumn: 50,
          endLine: 2,
          line: 2,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'unused' },
              messageId: 'removeUnusedVar',
              output: `
export function f(used: number /* keep */ ) {
  return used;
}
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
declare const Deco: ParameterDecorator;
export class C {
  m(@Deco /* keep */ a: number) {}
}
      `,
      errors: [
        {
          column: 22,
          data: { action: 'defined', additional: '', varName: 'a' },
          endColumn: 23,
          endLine: 4,
          line: 4,
          messageId: 'unusedVar',
          suggestions: [
            {
              data: { varName: 'a' },
              messageId: 'removeUnusedVar',
              output: `
declare const Deco: ParameterDecorator;
export class C {
  m( /* keep */ ) {}
}
      `,
            },
          ],
        },
      ],
    },
  ],
});
