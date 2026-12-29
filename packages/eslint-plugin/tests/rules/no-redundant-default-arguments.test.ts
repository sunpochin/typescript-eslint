import { noFormat } from '@typescript-eslint/rule-tester';

import rule from '../../src/rules/no-redundant-default-arguments';
import { createRuleTesterWithTypes } from '../RuleTester';

const ruleTester = createRuleTesterWithTypes();

ruleTester.run('no-redundant-default-arguments', rule, {
  valid: [
    // Positional arguments
    `
function foo(value = 0) {}
foo();
    `,
    `
function foo(value = 0) {}
foo(1);
    `,
    `
function foo(value = 0) {}
const n = 0;
foo(n);
    `,
    `
const DEFAULT_VALUE = 5;
function foo(value = DEFAULT_VALUE) {}
foo(5);
    `,
    `
function foo(value = 0, other = 1) {}
foo(0, 2);
    `,
    `
function foo(first: number, value = 20) {}
declare const values: [number];
foo(...values, 20);
    `,
    `
function foo(value = 20, ...rest: number[]) {}
declare const values: number[];
foo(20, ...values);
    `,
    `
function foo(first: number, { value = 5 }: { value?: number }) {}
declare const values: [number];
foo(...values, { value: 5 });
    `,
    `
function foo(value?: number) {}
foo(0);
    `,
    `
function foo(value = -0) {}
foo(0);
    `,
    `
function foo(value = 0) {}
foo(-0);
    `,
    `
function foo(value = 0) {}
foo(undefined);
    `,
    `
function foo(value: RegExp = /a/) {}
foo(/a/);
    `,
    `
function foo(value = [1]) {}
foo([1]);
    `,
    `
function foo(value = { a: 1 }) {}
foo({ a: 1 });
    `,
    `
function foo(value: number = 0) {}
foo(0 + 0);
    `,
    `
function foo(value: number | Record<string, never> = 0) {}
foo({});
    `,
    `
function foo(value = 'all') {}
const x = 'a';
foo(\`\${x}ll\`);
    `,
    `
const foo: {
  (value: number): string;
  (): number;
} = (value = 0) => (value === 0 ? 'zero' : 1);
foo(0);
    `,
    `
function foo<T>(config: { item?: T } = {}) {
  return config;
}
foo({});
    `,
    `
function foo<T>(map: Record<string, T> = {}) {
  return map;
}
foo({});
    `,
    `
function foo<T>(
  fn: { (x: T): void } = () => {},
  fallback: { get?: () => T } = {},
) {
  return { fn, fallback };
}
foo(undefined, {});
    `,
    `
function foo({ a = 1, b = 2 }: { a?: number; b?: number }) {}
foo({
  get a() {
    return 1;
  },
  b: 3,
});
    `,
    `
class NoCtor {}
new NoCtor();
    `,
    `
declare function getBase(): new (x?: number) => object;
class Sub extends getBase() {}
new Sub(0);
    `,

    // Mutable, shadowed, reassigned, or indirectly typed bindings
    `
let foo = (value = 0) => {};
foo(0);
    `,
    `
function foo(value = 0) {}
declare const other: (value?: number) => void;
foo = other;
foo(0);
    `,
    `
function foo(value = 0) {}
const bar: typeof foo = (value = 1) => {};
bar(0);
    `,
    `
function foo(value = 0) {}
function run(cb: typeof foo) {
  cb(0);
}
run((value = 1) => {});
    `,
    `
declare const foo: (value?: number) => void;
foo(0);
    `,
    `
function foo(value = 0) {}
function call() {
  function foo(value = 1) {}
  foo(0);
}
call();
    `,
    `
const object = {
  foo(value = 0) {},
};
object.foo(0);
    `,
    `
const cond = Math.random() > 0.5;
const foo = cond ? (value = 0) => {} : (value = 1) => {};
foo(0);
    `,
    `
const foo: (value: number) => void = (value = 0) => {};
foo(0);
    `,

    // Overloads
    `
function foo(value: number): string;
function foo(): number;
function foo(value = 0): number | string {
  return value;
}
foo(0);
    `,
    `
class Foo {
  constructor(value: number);
  constructor();
  constructor(value = 0) {}
}
new Foo(0);
    `,

    // Polymorphic class methods and constructors
    `
class Base {
  method(value = 0) {}
}
class Sub extends Base {
  override method(value = 1) {}
}
declare const instance: Base;
instance.method(0);
    `,
    `
class Base {
  constructor(value = 0) {}
}
declare const Ctor: typeof Base;
new Ctor(0);
    `,

    // Generic type parameter inference
    `
function foo<T extends string = string>(mode: T = 'a' as T): T {
  return mode;
}
foo('a');
    `,
    `
function foo<T extends string = string>({
  mode = 'a' as T,
}: { mode?: T } = {}): T {
  return mode;
}
foo({ mode: 'a' });
    `,
    `
function foo<T>(items: T[] = []): T[] {
  return items;
}
foo([]);
    `,

    // Object destructuring valid cases
    `
function foo({ value = 0 }: { value?: number }) {}
foo({ value: 1 });
    `,
    `
function foo({ value = 0 }: { value?: number }) {}
const value = 0;
foo({ value });
    `,
    `
function foo({ value = 0 }: { value?: number }) {}
declare const other: { value?: number };
foo({ value: 0, ...other });
    `,
    `
function foo({ value = 0 }: { value?: number }) {}
declare const other: { value?: number };
foo({ ...other, value: 0 });
    `,
    `
function foo({ value = 0 }: { value: number }) {}
foo({ value: 0 });
    `,
    `
function foo({ value = 0 }: { value: number | undefined }) {}
foo({ value: 0 });
    `,
    `
type Options = { mode: 'a'; x: number } | { mode: 'b'; y: string };
function foo({ mode = 'a' }: Options) {}
foo({ mode: 'a', x: 1 });
    `,
    `
function foo({ value = 0 }: { value?: number }) {}
foo({ value: 1, value: 0 });
    `,
    `
function foo({ value = 0 }: { value?: number }) {}
declare const dynamicKey: string;
foo({ [dynamicKey]: 1, value: 0 });
    `,
    `
function foo({ value = 0 }: { value?: number }) {}
foo({});
    `,

    // Enums valid cases
    `
enum Direction {
  Down = 'DOWN',
  Up = 'UP',
}
function move(direction = Direction.Up) {}
move(Direction.Down);
    `,
    `
enum Code {
  A = 0,
  B = 0,
}
function handle(code = Code.A) {}
handle(Code.B);
    `,
    `
enum Direction {
  Up = 'UP',
}
function move(direction = Direction.Up) {}
const obj = { dir: Direction.Up as const };
move(obj.dir);
    `,
    `
declare function getVal(): number;
enum Dynamic {
  A = getVal(),
}
function handle(value = Dynamic.A) {}
handle(Dynamic.A);
    `,

    // JSX valid cases
    {
      code: `
function Foo({ value = 5 }: { value?: number }) {
  return null;
}
<Foo value={6} />;
      `,
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
    {
      code: `
function Foo({ value = 5 }: { value?: number }) {
  return null;
}
const value = 5;
<Foo value={value} />;
      `,
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
    {
      code: `
function Foo({ value = 5 }: { value?: number }) {
  return null;
}
declare const props: { value?: number };
<Foo value={5} {...props} />;
      `,
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
    {
      code: `
function Foo({ value = 5 }: { value?: number }) {
  return null;
}
declare const props: { value?: number };
<Foo {...props} value={5} />;
      `,
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
    {
      code: `
function div({ title = 'a' }: { title?: string }) {
  return null;
}
<div title="a" />;
      `,
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
    {
      code: `
function Foo({ value = 5 }: { value: number }) {
  return null;
}
<Foo value={5} />;
      `,
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
    {
      code: `
function Foo({ enabled = false }: { enabled?: boolean }) {
  return null;
}
<Foo enabled />;
      `,
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
    {
      code: `
function Foo({ children = 'a' }: { children?: string }) {
  return null;
}
<Foo children="a">other</Foo>;
      `,
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },

    // Cross-file valid cases
    `
import { exportedFn } from './redundant-default-arguments';
exportedFn(1);
    `,
    {
      code: `
import { ExportedComponent } from './redundant-default-arguments';
<ExportedComponent disabled />;
      `,
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    },
  ],
  invalid: [
    // Positional primitive defaults
    {
      code: `
function foo(defaultPage = 20) {}
foo(20);
      `,
      errors: [
        {
          column: 5,
          data: { name: 'defaultPage', value: '20' },
          endColumn: 7,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(defaultPage = 20) {}
foo();
      `,
    },
    {
      code: `
foo(0);
function foo(value = 0) {}
      `,
      errors: [
        {
          column: 5,
          data: { name: 'value', value: '0' },
          endColumn: 6,
          endLine: 2,
          line: 2,
          messageId: 'redundantArgument',
        },
      ],
      output: `
foo();
function foo(value = 0) {}
      `,
    },
    {
      code: `
const foo = (value = 'all') => {};
foo('all');
      `,
      errors: [
        {
          column: 5,
          data: { name: 'value', value: '"all"' },
          endColumn: 10,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
const foo = (value = 'all') => {};
foo();
      `,
    },
    {
      code: `
const foo = function (value = false) {};
foo(false);
      `,
      errors: [
        {
          column: 5,
          data: { name: 'value', value: 'false' },
          endColumn: 10,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
const foo = function (value = false) {};
foo();
      `,
    },
    {
      code: `
function foo(value = null) {}
foo(null);
      `,
      errors: [
        {
          column: 5,
          data: { name: 'value', value: 'null' },
          endColumn: 9,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(value = null) {}
foo();
      `,
    },
    {
      code: `
function foo(value = -1) {}
foo(-1);
      `,
      errors: [
        {
          column: 5,
          data: { name: 'value', value: '-1' },
          endColumn: 7,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(value = -1) {}
foo();
      `,
    },
    {
      code: `
function foo(value = -0) {}
foo(-0);
      `,
      errors: [
        {
          column: 5,
          data: { name: 'value', value: '-0' },
          endColumn: 7,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(value = -0) {}
foo();
      `,
    },
    {
      code: `
function foo(value = +1) {}
foo(1);
      `,
      errors: [
        {
          column: 5,
          data: { name: 'value', value: '1' },
          endColumn: 6,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(value = +1) {}
foo();
      `,
    },
    {
      code: `
function foo(value = 1_000n) {}
foo(1000n);
      `,
      errors: [
        {
          column: 5,
          data: { name: 'value', value: '1000n' },
          endColumn: 10,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(value = 1_000n) {}
foo();
      `,
    },
    {
      code: `
function foo(value = -1n) {}
foo(-1n);
      `,
      errors: [
        {
          column: 5,
          data: { name: 'value', value: '-1n' },
          endColumn: 8,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(value = -1n) {}
foo();
      `,
    },
    {
      code: `
function foo(value = \`all\`) {}
foo('all');
      `,
      errors: [
        {
          column: 5,
          data: { name: 'value', value: '"all"' },
          endColumn: 10,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(value = \`all\`) {}
foo();
      `,
    },
    {
      code: `
function foo(value = 'all') {}
foo(\`all\`);
      `,
      errors: [
        {
          column: 5,
          data: { name: 'value', value: '"all"' },
          endColumn: 10,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(value = 'all') {}
foo();
      `,
    },
    {
      code: `
function foo(value = 0) {}
foo(1);
foo(0);
      `,
      errors: [
        {
          column: 5,
          data: { name: 'value', value: '0' },
          endColumn: 6,
          endLine: 4,
          line: 4,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(value = 0) {}
foo(1);
foo();
      `,
    },
    {
      code: `
const fn = function self(value = 0) {
  if (Math.random()) {
    self(0);
  }
};
fn(1);
      `,
      errors: [
        {
          column: 10,
          data: { name: 'value', value: '0' },
          endColumn: 11,
          endLine: 4,
          line: 4,
          messageId: 'redundantArgument',
        },
      ],
      output: `
const fn = function self(value = 0) {
  if (Math.random()) {
    self();
  }
};
fn(1);
      `,
    },
    {
      code: `
function foo(items: string[] = []) {}
foo([]);
      `,
      errors: [
        {
          column: 5,
          data: { name: 'items', value: '[]' },
          endColumn: 7,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(items: string[] = []) {}
foo();
      `,
    },
    {
      code: `
const foo = (value = 5 as const) => {};
foo(5 as const);
      `,
      errors: [
        {
          column: 5,
          data: { name: 'value', value: '5' },
          endColumn: 15,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
const foo = (value = 5 as const) => {};
foo();
      `,
    },
    {
      code: `
function foo(value = 0) {}
foo(0);
      `,
      errors: [
        {
          column: 5,
          data: { name: 'value', value: '0' },
          endColumn: 6,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(value = 0) {}
foo();
      `,
    },
    {
      code: `
function foo(first: number, second = 2) {}
foo(1, 2);
      `,
      errors: [
        {
          column: 8,
          data: { name: 'second', value: '2' },
          endColumn: 9,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(first: number, second = 2) {}
foo(1);
      `,
    },
    {
      code: `
function foo(enabled = false, mode = 'all') {}
foo(false, 'all');
      `,
      errors: [
        {
          column: 5,
          data: { name: 'enabled', value: 'false' },
          endColumn: 10,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
        {
          column: 12,
          data: { name: 'mode', value: '"all"' },
          endColumn: 17,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(enabled = false, mode = 'all') {}
foo();
      `,
    },

    // Preserving comments in positional argument fixes
    {
      code: `
function foo(first = false, second = true) {}
foo(/* a */ false /* b */, /* c */ true /* d */);
      `,
      errors: [
        {
          column: 13,
          data: { name: 'first', value: 'false' },
          endColumn: 18,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
        {
          column: 36,
          data: { name: 'second', value: 'true' },
          endColumn: 40,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(first = false, second = true) {}
foo(/* a */  /* b */ /* c */  /* d */);
      `,
    },
    {
      code: noFormat`
function foo(first: number, second = 2) {}
foo(1, /* keep */ (2));
      `,
      errors: [
        {
          column: 20,
          data: { name: 'second', value: '2' },
          endColumn: 21,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(first: number, second = 2) {}
foo(1 /* keep */ );
      `,
    },
    {
      code: noFormat`
function foo(first: number, second = 2) {}
foo(1, /* keep */ 2,);
      `,
      errors: [
        {
          column: 19,
          data: { name: 'second', value: '2' },
          endColumn: 20,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(first: number, second = 2) {}
foo(1 /* keep */ );
      `,
    },

    // Const aliases, IIFEs, namespaces, classes, private/static/super methods
    {
      code: `
function foo(value = 0) {}
const bar = foo;
bar(0);
      `,
      errors: [
        {
          column: 5,
          data: { name: 'value', value: '0' },
          endColumn: 6,
          endLine: 4,
          line: 4,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo(value = 0) {}
const bar = foo;
bar();
      `,
    },
    {
      code: `
((value = 0) => value)(0);
      `,
      errors: [
        {
          column: 24,
          data: { name: 'value', value: '0' },
          endColumn: 25,
          endLine: 2,
          line: 2,
          messageId: 'redundantArgument',
        },
      ],
      output: `
((value = 0) => value)();
      `,
    },
    {
      code: `
namespace Utils {
  export function format(indent = 2) {}
}
Utils.format(2);
      `,
      errors: [
        {
          column: 14,
          data: { name: 'indent', value: '2' },
          endColumn: 15,
          endLine: 5,
          line: 5,
          messageId: 'redundantArgument',
        },
      ],
      output: `
namespace Utils {
  export function format(indent = 2) {}
}
Utils.format();
      `,
    },
    {
      code: `
class Counter {
  constructor(public start = 0) {}
}
new Counter(0);
      `,
      errors: [
        {
          column: 13,
          data: { name: 'start', value: '0' },
          endColumn: 14,
          endLine: 5,
          line: 5,
          messageId: 'redundantArgument',
        },
      ],
      output: `
class Counter {
  constructor(public start = 0) {}
}
new Counter();
      `,
    },
    {
      code: `
class Base {
  constructor(value = 0) {}
}
class Sub extends Base {}
new Sub(0);
      `,
      errors: [
        {
          column: 9,
          data: { name: 'value', value: '0' },
          endColumn: 10,
          endLine: 6,
          line: 6,
          messageId: 'redundantArgument',
        },
      ],
      output: `
class Base {
  constructor(value = 0) {}
}
class Sub extends Base {}
new Sub();
      `,
    },
    {
      code: `
class Base {
  constructor(value = 0) {}
}
class Sub extends Base {
  constructor() {
    super(0);
  }
}
      `,
      errors: [
        {
          column: 11,
          data: { name: 'value', value: '0' },
          endColumn: 12,
          endLine: 7,
          line: 7,
          messageId: 'redundantArgument',
        },
      ],
      output: `
class Base {
  constructor(value = 0) {}
}
class Sub extends Base {
  constructor() {
    super();
  }
}
      `,
    },
    {
      code: `
class Base {
  greet(name = 'world') {}
}
class Sub extends Base {
  override greet(name = 'everyone') {
    super.greet('world');
  }
}
      `,
      errors: [
        {
          column: 17,
          data: { name: 'name', value: '"world"' },
          endColumn: 24,
          endLine: 7,
          line: 7,
          messageId: 'redundantArgument',
        },
      ],
      output: `
class Base {
  greet(name = 'world') {}
}
class Sub extends Base {
  override greet(name = 'everyone') {
    super.greet();
  }
}
      `,
    },
    {
      code: `
new (class {
  constructor(value = 0) {}
})(0);
      `,
      errors: [
        {
          column: 4,
          data: { name: 'value', value: '0' },
          endColumn: 5,
          endLine: 4,
          line: 4,
          messageId: 'redundantArgument',
        },
      ],
      output: `
new (class {
  constructor(value = 0) {}
})();
      `,
    },
    {
      code: `
const Box = class {
  constructor(size = 4) {}
};
new Box(4);
      `,
      errors: [
        {
          column: 9,
          data: { name: 'size', value: '4' },
          endColumn: 10,
          endLine: 5,
          line: 5,
          messageId: 'redundantArgument',
        },
      ],
      output: `
const Box = class {
  constructor(size = 4) {}
};
new Box();
      `,
    },
    {
      code: `
class Service {
  private helper(this: Service, retries = 3) {}
  run() {
    this.helper(3);
  }
}
      `,
      errors: [
        {
          column: 17,
          data: { name: 'retries', value: '3' },
          endColumn: 18,
          endLine: 5,
          line: 5,
          messageId: 'redundantArgument',
        },
      ],
      output: `
class Service {
  private helper(this: Service, retries = 3) {}
  run() {
    this.helper();
  }
}
      `,
    },
    {
      code: `
class Service {
  #internal(delay = 100) {}
  run() {
    this.#internal(100);
  }
}
      `,
      errors: [
        {
          column: 20,
          data: { name: 'delay', value: '100' },
          endColumn: 23,
          endLine: 5,
          line: 5,
          messageId: 'redundantArgument',
        },
      ],
      output: `
class Service {
  #internal(delay = 100) {}
  run() {
    this.#internal();
  }
}
      `,
    },
    {
      code: `
class Service {
  static create(limit = 10) {}
  run() {
    Service.create(10);
  }
}
      `,
      errors: [
        {
          column: 20,
          data: { name: 'limit', value: '10' },
          endColumn: 22,
          endLine: 5,
          line: 5,
          messageId: 'redundantArgument',
        },
      ],
      output: `
class Service {
  static create(limit = 10) {}
  run() {
    Service.create();
  }
}
      `,
    },

    // Enums
    {
      code: `
enum Direction {
  Down = 'DOWN',
  Up = 'UP',
}
function move(direction = Direction.Up) {}
move(Direction.Up);
      `,
      errors: [
        {
          column: 6,
          data: { name: 'direction', value: 'Direction.Up' },
          endColumn: 18,
          endLine: 7,
          line: 7,
          messageId: 'redundantArgument',
        },
      ],
      output: `
enum Direction {
  Down = 'DOWN',
  Up = 'UP',
}
function move(direction = Direction.Up) {}
move();
      `,
    },

    // Generic functions where parameter does not affect inference or type args are explicit
    {
      code: `
function foo<T>(item: T, limit = 20) {}
foo('hello', 20);
      `,
      errors: [
        {
          column: 14,
          data: { name: 'limit', value: '20' },
          endColumn: 16,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo<T>(item: T, limit = 20) {}
foo('hello');
      `,
    },
    {
      code: `
function foo<T extends string = string>(mode: T = 'a' as T): T {
  return mode;
}
foo<'a'>('a');
      `,
      errors: [
        {
          column: 10,
          data: { name: 'mode', value: '"a"' },
          endColumn: 13,
          endLine: 5,
          line: 5,
          messageId: 'redundantArgument',
        },
      ],
      output: `
function foo<T extends string = string>(mode: T = 'a' as T): T {
  return mode;
}
foo<'a'>();
      `,
    },

    // Object destructuring
    {
      code: `
function foo({ value = 5 }: { value?: number }) {}
foo({ value: 5 });
      `,
      errors: [
        {
          column: 7,
          data: { name: 'value', value: '5' },
          endColumn: 15,
          endLine: 3,
          line: 3,
          messageId: 'redundantProperty',
        },
      ],
      output: `
function foo({ value = 5 }: { value?: number }) {}
foo({});
      `,
    },
    {
      code: `
function foo({ value: localValue = 5 }: { value?: number }) {}
foo({ value: 5 });
      `,
      errors: [
        {
          column: 7,
          data: { name: 'value', value: '5' },
          endColumn: 15,
          endLine: 3,
          line: 3,
          messageId: 'redundantProperty',
        },
      ],
      output: `
function foo({ value: localValue = 5 }: { value?: number }) {}
foo({});
      `,
    },
    {
      code: `
function foo({ first = 1, second = 2 }: { first?: number; second?: number }) {}
foo({ first: 1, second: 2 });
      `,
      errors: [
        {
          column: 7,
          data: { name: 'first', value: '1' },
          endColumn: 15,
          endLine: 3,
          line: 3,
          messageId: 'redundantProperty',
        },
        {
          column: 17,
          data: { name: 'second', value: '2' },
          endColumn: 26,
          endLine: 3,
          line: 3,
          messageId: 'redundantProperty',
        },
      ],
      output: [
        `
function foo({ first = 1, second = 2 }: { first?: number; second?: number }) {}
foo({ second: 2 });
      `,
        `
function foo({ first = 1, second = 2 }: { first?: number; second?: number }) {}
foo({});
      `,
      ],
    },
    {
      code: `
function foo({ a = 1, b = 2 }: { a?: number; b?: number } = {}) {}
foo({ a: 1, b: 3 });
      `,
      errors: [
        {
          column: 7,
          data: { name: 'a', value: '1' },
          endColumn: 11,
          endLine: 3,
          line: 3,
          messageId: 'redundantProperty',
        },
      ],
      output: `
function foo({ a = 1, b = 2 }: { a?: number; b?: number } = {}) {}
foo({ b: 3 });
      `,
    },
    {
      code: `
function foo({ a = 1 }: { a?: number } = {}) {}
foo({ a: 1 });
      `,
      errors: [
        {
          column: 7,
          data: { name: 'a', value: '1' },
          endColumn: 11,
          endLine: 3,
          line: 3,
          messageId: 'redundantProperty',
        },
      ],
      output: [
        `
function foo({ a = 1 }: { a?: number } = {}) {}
foo({});
      `,
        `
function foo({ a = 1 }: { a?: number } = {}) {}
foo();
      `,
      ],
    },
    {
      code: `
function foo({ a = 1 }: { a?: number } = {}) {}
foo({});
      `,
      errors: [
        {
          column: 5,
          data: { value: '{}' },
          endColumn: 7,
          endLine: 3,
          line: 3,
          messageId: 'redundantDestructuredArgument',
        },
      ],
      output: `
function foo({ a = 1 }: { a?: number } = {}) {}
foo();
      `,
    },
    {
      code: `
function foo({ nested: { a = 1 } = {} }: { nested?: { a?: number } } = {}) {}
foo({ nested: { a: 1 } });
      `,
      errors: [
        {
          column: 17,
          data: { name: 'a', value: '1' },
          endColumn: 21,
          endLine: 3,
          line: 3,
          messageId: 'redundantProperty',
        },
      ],
      output: [
        `
function foo({ nested: { a = 1 } = {} }: { nested?: { a?: number } } = {}) {}
foo({ nested: {} });
      `,
        `
function foo({ nested: { a = 1 } = {} }: { nested?: { a?: number } } = {}) {}
foo({});
      `,
        `
function foo({ nested: { a = 1 } = {} }: { nested?: { a?: number } } = {}) {}
foo();
      `,
      ],
    },
    {
      code: `
function foo({ value = 5 }: { value?: number }, ...rest: number[]) {}
declare const values: number[];
foo({ value: 5 }, ...values);
      `,
      errors: [
        {
          column: 7,
          data: { name: 'value', value: '5' },
          endColumn: 15,
          endLine: 4,
          line: 4,
          messageId: 'redundantProperty',
        },
      ],
      output: `
function foo({ value = 5 }: { value?: number }, ...rest: number[]) {}
declare const values: number[];
foo({}, ...values);
      `,
    },
    {
      code: `
function foo({ 'a-b': ab = 1, ...rest }: { 'a-b'?: number; extra?: boolean }) {}
foo({ 'a-b': 1, extra: true });
      `,
      errors: [
        {
          column: 7,
          data: { name: 'a-b', value: '1' },
          endColumn: 15,
          endLine: 3,
          line: 3,
          messageId: 'redundantProperty',
        },
      ],
      output: `
function foo({ 'a-b': ab = 1, ...rest }: { 'a-b'?: number; extra?: boolean }) {}
foo({ extra: true });
      `,
    },
    {
      code: `
function foo({ 0: zero = 2 }: { 0?: number }) {}
foo({ 0: 2 });
      `,
      errors: [
        {
          column: 7,
          data: { name: '0', value: '2' },
          endColumn: 11,
          endLine: 3,
          line: 3,
          messageId: 'redundantProperty',
        },
      ],
      output: `
function foo({ 0: zero = 2 }: { 0?: number }) {}
foo({});
      `,
    },
    {
      code: `
function foo({ ['c']: c = 3 }: { c?: number }) {}
foo({ ['c']: 3 });
      `,
      errors: [
        {
          column: 7,
          data: { name: 'c', value: '3' },
          endColumn: 15,
          endLine: 3,
          line: 3,
          messageId: 'redundantProperty',
        },
      ],
      output: `
function foo({ ['c']: c = 3 }: { c?: number }) {}
foo({});
      `,
    },
    {
      code: `
function foo({ [4]: four = 5 }: { 4?: number }) {}
foo({ 4: 5 });
      `,
      errors: [
        {
          column: 7,
          data: { name: '4', value: '5' },
          endColumn: 11,
          endLine: 3,
          line: 3,
          messageId: 'redundantProperty',
        },
      ],
      output: `
function foo({ [4]: four = 5 }: { 4?: number }) {}
foo({});
      `,
    },
    {
      code: `
function foo({ value = 5 }: any) {}
foo({ value: 5 });
      `,
      errors: [
        {
          column: 7,
          data: { name: 'value', value: '5' },
          endColumn: 15,
          endLine: 3,
          line: 3,
          messageId: 'redundantProperty',
        },
      ],
      output: `
function foo({ value = 5 }: any) {}
foo({});
      `,
    },
    {
      code: `
function foo({ a = 1, b = 2 }: { a?: number; b?: number }) {}
foo({ /* keep1 */ a: 1, /* keep2 */ b: 3 });
      `,
      errors: [
        {
          column: 19,
          data: { name: 'a', value: '1' },
          endColumn: 23,
          endLine: 3,
          line: 3,
          messageId: 'redundantProperty',
        },
      ],
      output: `
function foo({ a = 1, b = 2 }: { a?: number; b?: number }) {}
foo({ /* keep1 */   /* keep2 */ b: 3 });
      `,
    },
    {
      code: `
function foo({ a = 1, b = 2 }: { a?: number; b?: number }) {}
foo({ a: 3, /* keep */ b: 2 });
      `,
      errors: [
        {
          column: 24,
          data: { name: 'b', value: '2' },
          endColumn: 28,
          endLine: 3,
          line: 3,
          messageId: 'redundantProperty',
        },
      ],
      output: `
function foo({ a = 1, b = 2 }: { a?: number; b?: number }) {}
foo({ a: 3 /* keep */   });
      `,
    },
    {
      code: noFormat`
function foo({ a = 1, b = 2 }: { a?: number; b?: number }) {}
foo({ a: 3, /* keep */ b: 2, });
      `,
      errors: [
        {
          column: 24,
          data: { name: 'b', value: '2' },
          endColumn: 28,
          endLine: 3,
          line: 3,
          messageId: 'redundantProperty',
        },
      ],
      output: `
function foo({ a = 1, b = 2 }: { a?: number; b?: number }) {}
foo({ a: 3, /* keep */   });
      `,
    },

    // JSX props
    {
      code: `
function Foo({ value = 5 }: { value?: number }) {
  return null;
}
<Foo value={5} />;
      `,
      errors: [
        {
          column: 6,
          data: { name: 'value', value: '5' },
          endColumn: 15,
          endLine: 5,
          line: 5,
          messageId: 'redundantProp',
        },
      ],
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      output: `
function Foo({ value = 5 }: { value?: number }) {
  return null;
}
<Foo />;
      `,
    },
    {
      code: `
const Foo = ({ label = 'hello' }: { label?: string }) => null;
<Foo label="hello" />;
      `,
      errors: [
        {
          column: 6,
          data: { name: 'label', value: '"hello"' },
          endColumn: 19,
          endLine: 3,
          line: 3,
          messageId: 'redundantProp',
        },
      ],
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      output: `
const Foo = ({ label = 'hello' }: { label?: string }) => null;
<Foo />;
      `,
    },
    {
      code: `
function Foo({ enabled = true }: { enabled?: boolean }) {
  return null;
}
<Foo enabled />;
      `,
      errors: [
        {
          column: 6,
          data: { name: 'enabled', value: 'true' },
          endColumn: 13,
          endLine: 5,
          line: 5,
          messageId: 'redundantProp',
        },
      ],
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      output: `
function Foo({ enabled = true }: { enabled?: boolean }) {
  return null;
}
<Foo />;
      `,
    },
    {
      code: `
function Foo({ first = 1, second = 2 }: { first?: number; second?: number }) {
  return null;
}
<Foo first={1} second={2} />;
      `,
      errors: [
        {
          column: 6,
          data: { name: 'first', value: '1' },
          endColumn: 15,
          endLine: 5,
          line: 5,
          messageId: 'redundantProp',
        },
        {
          column: 16,
          data: { name: 'second', value: '2' },
          endColumn: 26,
          endLine: 5,
          line: 5,
          messageId: 'redundantProp',
        },
      ],
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      output: [
        `
function Foo({ first = 1, second = 2 }: { first?: number; second?: number }) {
  return null;
}
<Foo second={2} />;
      `,
        `
function Foo({ first = 1, second = 2 }: { first?: number; second?: number }) {
  return null;
}
<Foo />;
      `,
      ],
    },
    {
      code: `
function Foo<T>({ item, value = 5 }: { item: T; value?: number }) {
  return null;
}
<Foo<string> item="a" value={5} />;
      `,
      errors: [
        {
          column: 23,
          data: { name: 'value', value: '5' },
          endColumn: 32,
          endLine: 5,
          line: 5,
          messageId: 'redundantProp',
        },
      ],
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      output: `
function Foo<T>({ item, value = 5 }: { item: T; value?: number }) {
  return null;
}
<Foo<string> item="a" />;
      `,
    },
    {
      code: `
function Foo({ value = 5 }: { value?: number }) {
  return null;
}
<Foo /* keep */ value={5} />;
      `,
      errors: [
        {
          column: 17,
          data: { name: 'value', value: '5' },
          endColumn: 26,
          endLine: 5,
          line: 5,
          messageId: 'redundantProp',
        },
      ],
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      output: `
function Foo({ value = 5 }: { value?: number }) {
  return null;
}
<Foo /* keep */  />;
      `,
    },
    {
      code: `
function Foo({
  config: { enabled = true } = {},
}: {
  config?: { enabled?: boolean };
}) {
  return null;
}
<Foo config={{ enabled: true }} />;
      `,
      errors: [
        {
          column: 16,
          data: { name: 'enabled', value: 'true' },
          endColumn: 29,
          endLine: 9,
          line: 9,
          messageId: 'redundantProperty',
        },
      ],
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      output: [
        `
function Foo({
  config: { enabled = true } = {},
}: {
  config?: { enabled?: boolean };
}) {
  return null;
}
<Foo config={{}} />;
      `,
        `
function Foo({
  config: { enabled = true } = {},
}: {
  config?: { enabled?: boolean };
}) {
  return null;
}
<Foo />;
      `,
      ],
    },

    // Cross-file imports
    {
      code: `
import { exportedFn } from './redundant-default-arguments';
exportedFn(0);
      `,
      errors: [
        {
          column: 12,
          data: { name: 'value', value: '0' },
          endColumn: 13,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
import { exportedFn } from './redundant-default-arguments';
exportedFn();
      `,
    },
    {
      code: `
import { exportedArrow } from './redundant-default-arguments';
exportedArrow({ limit: 20 });
      `,
      errors: [
        {
          column: 17,
          data: { name: 'limit', value: '20' },
          endColumn: 26,
          endLine: 3,
          line: 3,
          messageId: 'redundantProperty',
        },
      ],
      output: [
        `
import { exportedArrow } from './redundant-default-arguments';
exportedArrow({});
      `,
        `
import { exportedArrow } from './redundant-default-arguments';
exportedArrow();
      `,
      ],
    },
    {
      code: `
import defaultFn from './redundant-default-arguments';
defaultFn('default');
      `,
      errors: [
        {
          column: 11,
          data: { name: 'label', value: '"default"' },
          endColumn: 20,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
import defaultFn from './redundant-default-arguments';
defaultFn();
      `,
    },
    {
      code: `
import * as mod from './redundant-default-arguments';
mod.exportedFn(0);
      `,
      errors: [
        {
          column: 16,
          data: { name: 'value', value: '0' },
          endColumn: 17,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
import * as mod from './redundant-default-arguments';
mod.exportedFn();
      `,
    },
    {
      code: `
import * as mod from './redundant-default-arguments';
new mod.ExportedClass(10);
      `,
      errors: [
        {
          column: 23,
          data: { name: 'size', value: '10' },
          endColumn: 25,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
import * as mod from './redundant-default-arguments';
new mod.ExportedClass();
      `,
    },
    {
      code: `
import * as mod from './redundant-default-arguments';
new mod.ExportedClassExpr(1);
      `,
      errors: [
        {
          column: 27,
          data: { name: 'count', value: '1' },
          endColumn: 28,
          endLine: 3,
          line: 3,
          messageId: 'redundantArgument',
        },
      ],
      output: `
import * as mod from './redundant-default-arguments';
new mod.ExportedClassExpr();
      `,
    },
    {
      code: `
import { ExportedComponent } from './redundant-default-arguments';
<ExportedComponent disabled={false} />;
      `,
      errors: [
        {
          column: 20,
          data: { name: 'disabled', value: 'false' },
          endColumn: 36,
          endLine: 3,
          line: 3,
          messageId: 'redundantProp',
        },
      ],
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      output: `
import { ExportedComponent } from './redundant-default-arguments';
<ExportedComponent />;
      `,
    },
    {
      code: `
import * as mod from './redundant-default-arguments';
<mod.ExportedComponent disabled={false} />;
      `,
      errors: [
        {
          column: 24,
          data: { name: 'disabled', value: 'false' },
          endColumn: 40,
          endLine: 3,
          line: 3,
          messageId: 'redundantProp',
        },
      ],
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      output: `
import * as mod from './redundant-default-arguments';
<mod.ExportedComponent />;
      `,
    },
  ],
});
