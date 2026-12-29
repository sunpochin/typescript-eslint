import { noFormat } from '@typescript-eslint/rule-tester';

import rule from '../../src/rules/no-fallthrough';
import { createRuleTesterWithTypes } from '../RuleTester';

const ruleTester = createRuleTesterWithTypes();

ruleTester.run('no-fallthrough', rule, {
  valid: [
    // Base rule behavior
    `
declare const value: number;
switch (value) {
  case 0:
    break;
  case 1:
    break;
}
    `,
    `
declare const value: number;
function handle(): number {
  switch (value) {
    case 0:
      return 1;
    default:
      return 2;
  }
}
    `,
    `
declare const value: number;
switch (value) {
  case 0:
  case 1:
    break;
}
    `,
    `
declare const value: number;
switch (value) {
  case 0:
    doSomething();
  // falls through
  case 1:
    break;
}
declare function doSomething(): void;
    `,
    `
declare const value: number;
switch (value) {
  case 0: {
    doSomething();
    // falls through
  }
  case 1:
    break;
}
declare function doSomething(): void;
    `,
    {
      code: `
declare const value: number;
switch (value) {
  case 0:

  case 1:
    break;
}
      `,
      options: [{ allowEmptyCase: true }],
    },
    {
      code: `
declare const value: number;
switch (value) {
  case 0:
    doSomething();
  // break omitted intentionally
  case 1:
    break;
}
declare function doSomething(): void;
      `,
      options: [{ commentPattern: 'break omitted' }],
    },
    {
      code: `
declare const value: number;
switch (value) {
  case 0:
    doSomething();
  // falls through
  case 1:
    break;
}
declare function doSomething(): void;
      `,
      options: [{ reportUnusedFallthroughComment: true }],
    },

    // Exhaustive nested switch statements
    `
declare const n: { a: 1; b: 1 | 2 } | { a: 2 };
function handle(): number {
  switch (n.a) {
    case 1: {
      switch (n.b) {
        case 1:
          return 1;
        case 2:
          return 1;
      }
    }
    case 2: {
      return 2;
    }
  }
}
    `,
    `
function handle(x: 'A' | 'B', y: 'Ok' | 'Err'): number {
  switch (x) {
    case 'A':
      switch (y) {
        case 'Ok':
          return 1;
        case 'Err':
          return 0;
      }
    default:
      return -1;
  }
}
    `,
    `
function handle(x: number, y: boolean): number {
  switch (x) {
    case 0:
      switch (y) {
        case true:
          return 1;
        case false:
          return 2;
      }
    case 1:
      return 3;
  }
  return 0;
}
    `,
    `
enum Status {
  Ok,
  Err,
}
function handle(x: number, status: Status): number {
  switch (x) {
    case 0:
      switch (status) {
        case Status.Ok:
          return 1;
        case Status.Err:
          return 2;
      }
    case 1:
      return 3;
  }
  return 0;
}
    `,
    `
enum Direction {
  Up = 'UP',
  Down = 'DOWN',
}
function handle(x: number, direction: Direction): number {
  switch (x) {
    case 0:
      switch (direction) {
        case Direction.Up:
          return 1;
        case Direction.Down:
          return 2;
      }
    case 1:
      return 3;
  }
  return 0;
}
    `,
    `
const symA = Symbol('a');
const symB = Symbol('b');
function handle(x: number, s: typeof symA | typeof symB): number {
  switch (x) {
    case 0:
      switch (s) {
        case symA:
          return 1;
        case symB:
          return 2;
      }
    case 1:
      return 3;
  }
  return 0;
}
    `,
    `
function handle(x: number, y: 1n | 2n): number {
  switch (x) {
    case 0:
      switch (y) {
        case 1n:
          return 1;
        case 2n:
          return 2;
      }
    case 1:
      return 3;
  }
  return 0;
}
    `,
    `
function handle(x: number, y: null | undefined): number {
  switch (x) {
    case 0:
      switch (y) {
        case null:
          return 1;
        case undefined:
          return 2;
      }
    case 1:
      return 3;
  }
  return 0;
}
    `,
    `
function handle<T extends 'a' | 'b'>(x: number, y: T): number {
  switch (x) {
    case 0:
      switch (y) {
        case 'a':
          return 1;
        case 'b':
          return 2;
      }
    case 1:
      return 3;
  }
  return 0;
}
    `,
    `
const KEY_A = 'a';
const KEY_B = 'b';
function handle(x: number, y: 'a' | 'b'): number {
  switch (x) {
    case 0:
      switch (y) {
        case KEY_A:
          return 1;
        case KEY_B:
          return 2;
      }
    case 1:
      return 3;
  }
  return 0;
}
    `,
    `
function handle(x: number, y: 'a' | 'b'): number {
  switch (x) {
    case 0:
      switch (y) {
        case 'a':
        case 'b':
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
    `,
    `
function handle(x: number, y: 'a' | 'b'): void {
  outer: switch (x) {
    case 0:
      switch (y) {
        case 'a':
          break outer;
        case 'b':
          return;
      }
    case 1:
      break;
  }
}
    `,
    `
function handle(x: number, y: number): number {
  switch (x) {
    case 0:
      switch (y) {
        case 1:
          return 1;
        default:
          return 2;
      }
    case 1:
      return 3;
  }
  return 0;
}
    `,

    // Exhaustive typeof nested switch statements
    `
function handle(x: number, y: string | number): number {
  switch (x) {
    case 0:
      switch (typeof y) {
        case 'string':
          return 1;
        case 'number':
          return 2;
      }
    case 1:
      return 3;
  }
  return 0;
}
    `,
    `
function handle(x: number, y: string | number): number {
  switch (x) {
    case 0:
      switch (typeof y) {
        case \`string\`:
          return 1;
        case \`number\`:
          return 2;
      }
    case 1:
      return 3;
  }
  return 0;
}
    `,
    `
function handle(
  x: number,
  y: bigint | boolean | symbol | null | undefined,
): number {
  switch (x) {
    case 0:
      switch (typeof y) {
        case 'bigint':
        case 'boolean':
        case 'symbol':
        case 'object':
        case 'undefined':
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
    `,
    `
function handle(x: number, y: object): number {
  switch (x) {
    case 0:
      switch (typeof y) {
        case 'object':
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
    `,
    `
function handle(x: number, y: { count: number } | (() => void)): number {
  switch (x) {
    case 0:
      switch (typeof y) {
        case 'object':
        case 'function':
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
    `,
    `
type BrandedString = string & { readonly __brand: unique symbol };
function handle(x: number, y: BrandedString): number {
  switch (x) {
    case 0:
      switch (typeof y) {
        case 'string':
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
    `,
    `
function handle(x: number, y: { a: number } & { b: string }): number {
  switch (x) {
    case 0:
      switch (typeof y) {
        case 'object':
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
    `,
    `
function handle(x: number, y: (() => void) & { tag: string }): number {
  switch (x) {
    case 0:
      switch (typeof y) {
        case 'function':
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
    `,
    `
function handle(x: number, y: unknown): number {
  switch (x) {
    case 0:
      switch (typeof y) {
        case 'string':
        case 'number':
        case 'bigint':
        case 'boolean':
        case 'symbol':
        case 'undefined':
        case 'object':
        case 'function':
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
    `,
    `
function handle(x: number, y: void): number {
  switch (x) {
    case 0:
      switch (typeof y) {
        case 'undefined':
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
    `,

    // never-returning calls
    `
declare const x: number;
declare function fail(): never;
switch (x) {
  case 0:
    fail();
  case 1:
    break;
}
    `,
    `
declare const x: number;
function fail(): never {
  throw new Error('fail');
}
switch (x) {
  case 0:
    fail();
  case 1:
    break;
}
    `,
    `
type NeverAlias = never;
declare const x: number;
declare function fail(): NeverAlias;
switch (x) {
  case 0:
    fail();
  case 1:
    break;
}
    `,
    `
declare const x: number;
const fail: () => never = () => {
  throw new Error('fail');
};
switch (x) {
  case 0:
    fail();
  case 1:
    break;
}
    `,
    `
function handle(x: number, fail: () => never): void {
  switch (x) {
    case 0:
      fail();
    case 1:
      break;
  }
}
    `,
    noFormat`
declare const x: number;
declare function fail(): never;
switch (x) {
  case 0:
    (fail)();
  case 1:
    break;
}
    `,
    `
declare const x: number;
declare function fail(): never;
switch (x) {
  case 0:
    fail?.();
  case 1:
    break;
}
    `,
    `
declare const x: number;
declare const obj: { fail(): never };
switch (x) {
  case 0:
    obj.fail();
  case 1:
    break;
}
    `,
    `
declare const x: number;
declare const obj: { fail(): never };
switch (x) {
  case 0:
    obj?.fail();
  case 1:
    break;
}
    `,
    `
declare const x: number;
declare const obj: Readonly<{ fail: () => never }>;
switch (x) {
  case 0:
    obj.fail();
  case 1:
    break;
}
    `,
    `
declare const x: number;
declare const obj: Readonly<{ fail(): never }>;
switch (x) {
  case 0:
    obj.fail();
  case 1:
    break;
}
    `,
    `
class Base {
  fail(): never {
    throw new Error('fail');
  }
}
class Derived extends Base {
  #failPrivate(): never {
    throw new Error('private');
  }
  static failStatic(): never {
    throw new Error('static');
  }
  handle(x: number): void {
    switch (x) {
      case 0:
        this.fail();
      case 1:
        super.fail();
      case 2:
        this.#failPrivate();
      case 3:
        Derived.failStatic();
      case 4:
        break;
    }
  }
  static handleStatic(x: number): void {
    switch (x) {
      case 0:
        this.failStatic();
      case 1:
        break;
    }
  }
}
    `,
    `
class InitializerHost {
  fail(): never {
    throw new Error('fail');
  }
  static failStatic(): never {
    throw new Error('static');
  }
  field = (x: number): void => {
    switch (x) {
      case 0:
        this.fail();
      case 1:
        break;
    }
  };
  static {
    const x = 0;
    switch (x) {
      case 0:
        this.failStatic();
      case 1:
        break;
    }
  }
}
    `,
    `
function handle(this: { fail(): never }, x: number): void {
  switch (x) {
    case 0:
      this.fail();
    case 1:
      break;
  }
}
    `,
    `
namespace Errors {
  export function fail(): never {
    throw new Error('fail');
  }
}
function handle(x: number): void {
  switch (x) {
    case 0:
      Errors.fail();
    case 1:
      break;
  }
}
    `,
    `
declare const handlers: Array<() => never>;
function handle(x: number): void {
  for (const fail of handlers) {
    switch (x) {
      case 0:
        fail();
      case 1:
        break;
    }
  }
}
    `,
    `
declare function check(code: 1): never;
declare function check(code: 2): void;
function handle(x: number): void {
  switch (x) {
    case 0:
      check(1);
    case 1:
      break;
  }
}
    `,
    `
declare function fail<T>(value: T): never;
function handle(x: number): void {
  switch (x) {
    case 0:
      fail('boom');
    case 1:
      break;
  }
}
    `,

    // Assertion functions with statically false argument
    `
declare const x: number;
declare function assert(condition: unknown): asserts condition;
switch (x) {
  case 0:
    assert(false);
  case 1:
    break;
}
    `,
    noFormat`
declare const x: number;
declare const flag: boolean;
declare function assert(condition: unknown): asserts condition;
switch (x) {
  case 0:
    assert((flag && false));
  case 1:
    assert(false || false);
  case 2:
    break;
}
    `,

    // Control-flow combinations with TypeScript termination
    `
declare const x: number;
declare const flag: boolean;
declare function fail(): never;
function handle(): number {
  switch (x) {
    case 0:
      if (flag) {
        fail();
      } else {
        return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
    `,
    `
declare const x: number;
declare const flag: boolean;
declare function fail(): never;
switch (x) {
  case 0:
    if (true && true) {
      fail();
    }
  case 1:
    if (false || false) {
      // skipped
    } else {
      fail();
    }
  case 2:
    if (true || flag) {
      fail();
    }
  case 3:
    if (false && flag) {
      // skipped
    } else {
      fail();
    }
  case 4:
    break;
}
    `,
    `
declare const x: number;
declare function fail(): never;
declare function log(): void;
switch (x) {
  case 0:
    fail();
    log();
  case 1:
    break;
}
    `,
    `
declare const x: number;
declare function fail(): never;
function handle(): number {
  switch (x) {
    case 0:
      try {
        fail();
      } catch {
        return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
    `,
    `
declare const x: number;
declare function fail(): never;
declare function cleanup(): void;
switch (x) {
  case 0:
    try {
      fail();
    } finally {
      cleanup();
    }
  case 1:
    try {
      cleanup();
    } finally {
      fail();
    }
  case 2:
    break;
}
    `,
    `
declare const x: number;
declare const flag: boolean;
declare function fail(): never;
switch (x) {
  case 0:
    do {
      fail();
    } while (flag);
  case 1:
    do {
      if (flag) {
        continue;
      }
      fail();
    } while (true);
  case 2:
    while (true) {
      fail();
    }
  case 3:
    for (;;) {
      fail();
    }
  case 4:
    break;
}
    `,
    `
declare const x: number;
declare const flag: boolean;
declare function fail(): never;
while (flag) {
  switch (x) {
    case 0:
      if (flag) {
        continue;
      }
      fail();
    case 1:
      break;
  }
}
    `,
    `
declare const x: number;
declare const flag: boolean;
declare function fail(): never;
outer: while (flag) {
  switch (x) {
    case 0:
      if (flag) {
        continue outer;
      }
      fail();
    case 1:
      break;
  }
}
    `,
    `
declare const x: number;
declare const flag: boolean;
declare function fail(): never;
outer: while (flag) {
  switch (x) {
    case 0:
      inner: do {
        if (flag) {
          continue outer;
        }
        fail();
      } while (flag);
    case 1:
      break;
  }
}
    `,
    `
declare const x: number;
declare const y: 'a' | 'b';
declare const flag: boolean;
outer: while (flag) {
  switch (x) {
    case 0:
      switch (y) {
        case 'a':
          continue outer;
        case 'b':
          break outer;
      }
    case 1:
      break;
  }
}
    `,
    `
declare const x: number;
declare const flag: boolean;
declare function fail(): never;
switch (x) {
  case 0:
    if (flag && false) {
      // skipped
    } else {
      fail();
    }
  case 1:
    if (flag || true) {
      fail();
    }
  case 2:
    break;
}
    `,
    `
function handle(x: number, y: never): number {
  switch (x) {
    case 0:
      switch (typeof y) {
        case 'string':
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
    `,
    `
function handle(x: number, y: {} & { count: number }): number {
  switch (x) {
    case 0:
      switch (typeof y) {
        case 'object':
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
    `,
  ],
  invalid: [
    // Base rule behavior
    {
      code: `
declare const value: number;
declare function doSomething(): void;
switch (value) {
  case 0:
    doSomething();
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 8,
          line: 7,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const value: number;
declare function doSomething(): void;
switch (value) {
  case 0:
    doSomething();
  default:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 8,
          line: 7,
          messageId: 'default',
        },
      ],
    },
    {
      code: `
declare const value: number;
switch (value) {
  case 0:

  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 7,
          line: 6,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const value: number;
declare function doSomething(): void;
switch (value) {
  case 0:
    doSomething();
  /* globals foo -- falls through */
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 9,
          line: 8,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const value: number;
switch (value) {
  case 0:
    break;
  // falls through
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 19,
          endLine: 6,
          line: 6,
          messageId: 'unusedFallthroughComment',
        },
      ],
      options: [{ reportUnusedFallthroughComment: true }],
    },

    // Unused fallthrough comment on TypeScript-terminating cases
    {
      code: `
declare const value: number;
declare function fail(): never;
switch (value) {
  case 0:
    fail();
  // falls through
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 19,
          endLine: 7,
          line: 7,
          messageId: 'unusedFallthroughComment',
        },
      ],
      options: [{ reportUnusedFallthroughComment: true }],
    },
    {
      code: `
declare const value: number;
declare function fail(): never;
switch (value) {
  case 0: {
    fail();
    // falls through
  }
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 21,
          endLine: 7,
          line: 7,
          messageId: 'unusedFallthroughComment',
        },
      ],
      options: [{ reportUnusedFallthroughComment: true }],
    },
    {
      code: `
function handle(x: number, y: 'a' | 'b'): number {
  switch (x) {
    case 0:
      switch (y) {
        case 'a':
          return 1;
        case 'b':
          return 2;
      }
    // falls through
    case 1:
      return 3;
  }
  return 0;
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 21,
          endLine: 11,
          line: 11,
          messageId: 'unusedFallthroughComment',
        },
      ],
      options: [{ reportUnusedFallthroughComment: true }],
    },

    // Non-exhaustive nested switch statements
    {
      code: `
function handle(x: number, y: 'a' | 'b' | 'c'): number {
  switch (x) {
    case 0:
      switch (y) {
        case 'a':
          return 1;
        case 'b':
          return 2;
      }
    case 1:
      return 3;
  }
  return 0;
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 16,
          endLine: 12,
          line: 11,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
function handle(x: number, y: 'a' | 'b'): number {
  switch (x) {
    case 0:
      switch (y) {
        case 'a':
          break;
        case 'b':
          return 2;
      }
    case 1:
      return 3;
  }
  return 0;
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 16,
          endLine: 12,
          line: 11,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
function handle(x: number, y: 'a' | 'b'): number {
  switch (x) {
    case 0:
      switch (y) {
        case 'a':
          return 1;
        case 'b':
      }
    case 1:
      return 3;
  }
  return 0;
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 16,
          endLine: 11,
          line: 10,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
function handle(x: number, y: never): number {
  switch (x) {
    case 0:
      switch (y) {
        case 1:
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 16,
          endLine: 10,
          line: 9,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
function handle(x: number, y: 'a' | 'b', key: 'a' | 'b'): number {
  switch (x) {
    case 0:
      switch (y) {
        case key:
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 16,
          endLine: 10,
          line: 9,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
enum Status {
  Ok = 0,
  Err = 1,
}
function handle(x: number, status: Status): number {
  switch (x) {
    case 0:
      switch (status) {
        case 0:
          return 1;
        case 1:
          return 2;
      }
    case 1:
      return 3;
  }
  return 0;
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 16,
          endLine: 16,
          line: 15,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
function handle(x: number, y: 'a' | 'b'): number {
  switch (x) {
    case 0:
      switch (y) {
      }
    case 1:
      return 2;
  }
  return 0;
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 16,
          endLine: 8,
          line: 7,
          messageId: 'case',
        },
      ],
    },

    // Non-exhaustive typeof nested switch statements
    {
      code: `
function handle(x: number, y: string | number): number {
  switch (x) {
    case 0:
      switch (typeof y) {
        case 'string':
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 16,
          endLine: 10,
          line: 9,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
function handle(x: number, y: {}): number {
  switch (x) {
    case 0:
      switch (typeof y) {
        case 'string':
        case 'number':
        case 'bigint':
        case 'boolean':
        case 'symbol':
        case 'undefined':
        case 'object':
        case 'function':
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 16,
          endLine: 17,
          line: 16,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
function handle(x: number, y: string, target: 'string'): number {
  switch (x) {
    case 0:
      switch (typeof y) {
        case target:
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 16,
          endLine: 10,
          line: 9,
          messageId: 'case',
        },
      ],
    },

    // Non-terminating calls (matching TypeScript's control-flow rules)
    {
      code: `
declare const x: number;
const fail = (): never => {
  throw new Error('fail');
};
switch (x) {
  case 0:
    fail();
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 10,
          line: 9,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
function fail() {
  throw new Error('fail');
}
switch (x) {
  case 0:
    fail();
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 10,
          line: 9,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare function fail(): never;
switch (x) {
  case 0:
    const result = fail();
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 8,
          line: 7,
          messageId: 'case',
        },
      ],
    },
    {
      code: noFormat`
declare const x: number;
declare function fail(): never;
switch (x) {
  case 0:
    (fail());
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 8,
          line: 7,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare const fail: (() => never) | undefined;
switch (x) {
  case 0:
    fail?.();
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 8,
          line: 7,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare const obj: { fail(): never } | undefined;
switch (x) {
  case 0:
    obj?.fail();
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 8,
          line: 7,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
const obj = {
  fail(): never {
    throw new Error('fail');
  },
};
switch (x) {
  case 0:
    obj.fail();
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 12,
          line: 11,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
class Host {
  fail = (): never => {
    throw new Error('fail');
  };
  handle(x: number): void {
    switch (x) {
      case 0:
        this.fail();
      case 1:
        break;
    }
  }
}
      `,
      errors: [
        {
          column: 7,
          endColumn: 15,
          endLine: 11,
          line: 10,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare const obj: Record<'fail', () => never>;
switch (x) {
  case 0:
    obj.fail();
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 8,
          line: 7,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare const obj: { [key: string]: () => never };
switch (x) {
  case 0:
    obj.fail();
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 8,
          line: 7,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
class Host {
  get fail(): () => never {
    return () => {
      throw new Error('fail');
    };
  }
  handle(x: number): void {
    switch (x) {
      case 0:
        this.fail();
      case 1:
        break;
    }
  }
}
      `,
      errors: [
        {
          column: 7,
          endColumn: 15,
          endLine: 13,
          line: 12,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare const obj: { fail(): never };
switch (x) {
  case 0:
    obj['fail']();
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 8,
          line: 7,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare function check(code: 1): never;
declare function check(code: 2): void;
function handle(x: number): void {
  switch (x) {
    case 0:
      check(2);
    case 1:
      break;
  }
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 13,
          endLine: 9,
          line: 8,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare function fail<T extends never>(): T;
function handle(x: number): void {
  switch (x) {
    case 0:
      fail();
    case 1:
      break;
  }
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 13,
          endLine: 8,
          line: 7,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
type A = { fail(): never };
type B = { fail(): never };
declare const x: number;
declare const obj: A | B;
switch (x) {
  case 0:
    obj.fail();
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 10,
          line: 9,
          messageId: 'case',
        },
      ],
    },

    // Non-terminating assertion calls
    {
      code: `
declare const x: number;
declare const flag: boolean;
declare function assert(condition: unknown): asserts condition;
switch (x) {
  case 0:
    assert(flag);
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 9,
          line: 8,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare const flag: boolean;
declare function assert(condition: unknown): asserts condition;
switch (x) {
  case 0:
    assert(flag || false);
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 9,
          line: 8,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare function assertString(value: unknown): asserts value is string;
switch (x) {
  case 0:
    assertString(false);
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 8,
          line: 7,
          messageId: 'case',
        },
      ],
    },

    // Control-flow combinations that still fall through
    {
      code: `
declare const x: number;
declare const flag: boolean;
declare function fail(): never;
switch (x) {
  case 0:
    if (flag) {
      fail();
    }
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 11,
          line: 10,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare function fail(): never;
switch (x) {
  case 0:
    try {
      fail();
    } catch {
      // swallows error
    }
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 12,
          line: 11,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare const flag: boolean;
declare function fail(): never;
switch (x) {
  case 0:
    do {
      if (flag) {
        continue;
      }
      fail();
    } while (flag);
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 14,
          line: 13,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare const flag: boolean;
declare function fail(): never;
switch (x) {
  case 0:
    loop: do {
      if (flag) {
        continue loop;
      }
      fail();
    } while (flag);
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 14,
          line: 13,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare const flag: boolean;
declare function fail(): never;
switch (x) {
  case 0:
    while (flag) {
      fail();
    }
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 11,
          line: 10,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare const flag: boolean;
declare function fail(): never;
switch (x) {
  case 0:
    while (true) {
      if (flag) {
        break;
      }
      fail();
    }
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 14,
          line: 13,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare function fail(): never;
switch (x) {
  case 0:
    for (; false;) {
      fail();
    }
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 10,
          line: 9,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare const items: number[];
declare function fail(): never;
switch (x) {
  case 0:
    for (const item of items) {
      fail();
    }
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 11,
          line: 10,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare const flag: boolean;
declare function fail(): never;
switch (x) {
  case 0:
    block: {
      if (flag) {
        break block;
      }
      fail();
    }
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 14,
          line: 13,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare function fail(): never;
switch (x) {
  case 0:
    while (false) {
      fail();
    }
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 10,
          line: 9,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
class Base {}
class Derived extends Base {
  constructor(x: number) {
    switch (x) {
      case 0:
        super();
      case 1:
        break;
    }
  }
}
      `,
      errors: [
        {
          column: 7,
          endColumn: 15,
          endLine: 9,
          line: 8,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
declare const x: number;
declare global {
  function failGlobal(): never;
}
switch (x) {
  case 0:
    this.failGlobal();
  case 1:
    break;
}
      `,
      errors: [
        {
          column: 3,
          endColumn: 11,
          endLine: 10,
          line: 9,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
function handle<T>(x: number, y: T): number {
  switch (x) {
    case 0:
      switch (typeof y) {
        case 'string':
        case 'number':
        case 'bigint':
        case 'boolean':
        case 'symbol':
        case 'undefined':
        case 'object':
        case 'function':
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 16,
          endLine: 17,
          line: 16,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
function handle(x: number, y: string): number {
  switch (x) {
    case 0:
      switch (typeof y) {
      }
    case 1:
      return 2;
  }
  return 0;
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 16,
          endLine: 8,
          line: 7,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
function handle(x: number, y: string): number {
  switch (x) {
    case 0:
      switch (y) {
        case 'a':
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 16,
          endLine: 10,
          line: 9,
          messageId: 'case',
        },
      ],
    },
    {
      code: `
function handle(x: number, y: 'a' | 'b', key: string): number {
  switch (x) {
    case 0:
      switch (y) {
        case key:
          return 1;
      }
    case 1:
      return 2;
  }
  return 0;
}
      `,
      errors: [
        {
          column: 5,
          endColumn: 16,
          endLine: 10,
          line: 9,
          messageId: 'case',
        },
      ],
    },
  ],
});
