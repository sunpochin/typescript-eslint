/* eslint-disable perfectionist/sort-objects */
import type { TSESLint } from '@typescript-eslint/utils';

import * as parser from '@typescript-eslint/parser';
import { AST_NODE_TYPES, ESLintUtils } from '@typescript-eslint/utils';
import path from 'node:path';

import { RuleTester } from '../src/RuleTester';

const relativeTsconfigRootDir = path.relative(
  process.cwd(),
  path.join(__dirname, 'fixtures/relative-tsconfig-root'),
);

const rule = ESLintUtils.RuleCreator.withoutDocs({
  meta: {
    docs: {
      description: 'some description',
    },
    messages: {
      foo: 'It works',
      createError: 'Create error',
    },
    schema: [],
    type: 'problem',
    hasSuggestions: true,
  },
  create: context => ({
    Program(node): void {
      context.report({
        node,
        messageId: 'foo',
        suggest:
          node.body.length === 1 &&
          node.body[0].type === AST_NODE_TYPES.EmptyStatement
            ? [
                {
                  messageId: 'createError',
                  fix(fixer): TSESLint.RuleFix {
                    return fixer.replaceText(node, '//');
                  },
                },
              ]
            : [],
      });
    },
  }),
});

const typeAwareRule = ESLintUtils.RuleCreator.withoutDocs({
  meta: {
    docs: {
      description: 'reports the inferred type of a variable',
    },
    messages: {
      type: 'Type is {{type}}',
    },
    schema: [],
    type: 'problem',
  },
  create(context) {
    const services = ESLintUtils.getParserServices(context);
    const checker = services.program.getTypeChecker();

    return {
      VariableDeclarator(node): void {
        const tsNode = services.esTreeNodeToTSNodeMap.get(node.id);
        context.report({
          data: {
            type: checker.typeToString(checker.getTypeAtLocation(tsNode)),
          },
          messageId: 'type',
          node: node.id,
        });
      },
    };
  },
});

describe('rule tester filename', () => {
  new RuleTester().run('without tsconfigRootDir', rule, {
    invalid: [
      {
        name: 'absolute path',
        code: '_',
        errors: [{ messageId: 'foo' }],
        filename: '/an-absolute-path/foo.js',
      },
      {
        name: 'relative path above project',
        code: '_',
        errors: [{ messageId: 'foo' }],
        filename: '../foo.js',
      },
      {
        name: 'non-normalized relative path starting with ./',
        code: '_',
        errors: [{ messageId: 'foo' }],
        filename: './../../escaped/cwd/file.ts',
      },
      {
        name: 'non-normalized relative path ./../',
        code: '_',
        errors: [{ messageId: 'foo' }],
        filename: './../foo.js',
      },
      {
        name: 'non-normalized relative path with multiple ./',
        code: '_',
        errors: [{ messageId: 'foo' }],
        filename: '././../foo.js',
      },
      {
        name: 'non-normalized path a/../../',
        code: '_',
        errors: [{ messageId: 'foo' }],
        filename: 'a/../../file.ts',
      },
      {
        name: 'non-normalized path a/b/../c',
        code: '_',
        errors: [{ messageId: 'foo' }],
        filename: 'a/b/../c',
      },
      {
        name: 'non-normalized path with multiple slashes',
        code: '_',
        errors: [{ messageId: 'foo' }],
        filename: 'a/////////////../../../b',
      },
    ],
    valid: [],
  });

  new RuleTester({
    languageOptions: {
      parserOptions: {
        tsconfigRootDir: path.resolve('/some/path/that/totally/exists/'),
      },
    },
  }).run('with tsconfigRootDir', rule, {
    invalid: [
      {
        name: 'absolute path',
        code: '_',
        errors: [{ messageId: 'foo' }],
        filename: '/an-absolute-path/foo.js',
      },
      {
        name: 'relative path above project',
        code: '_',
        errors: [{ messageId: 'foo' }],
        filename: '../foo.js',
      },
      {
        name: 'non-normalized relative path starting with ./',
        code: '_',
        errors: [{ messageId: 'foo' }],
        filename: './../../escaped/cwd/file.ts',
      },
      {
        name: 'non-normalized relative path ./../',
        code: '_',
        errors: [{ messageId: 'foo' }],
        filename: './../foo.js',
      },
      {
        name: 'non-normalized relative path with multiple ./',
        code: '_',
        errors: [{ messageId: 'foo' }],
        filename: '././../foo.js',
      },
      {
        name: 'non-normalized path a/../../',
        code: '_',
        errors: [{ messageId: 'foo' }],
        filename: 'a/../../file.ts',
      },
      {
        name: 'non-normalized path a/b/../c',
        code: '_',
        errors: [{ messageId: 'foo' }],
        filename: 'a/b/../c',
      },
      {
        name: 'non-normalized path with multiple slashes',
        code: '_',
        errors: [{ messageId: 'foo' }],
        filename: 'a/////////////../../../b',
      },
    ],
    valid: [],
  });
});

describe('rule tester type-aware filename', () => {
  new RuleTester({
    languageOptions: {
      parser,
      parserOptions: {
        project: './tsconfig.json',
        tsconfigRootDir: relativeTsconfigRootDir,
      },
    },
  }).run('relative tsconfigRootDir', typeAwareRule, {
    invalid: [
      {
        code: 'const fixture: string = "fixture";',
        errors: [{ data: { type: 'string' }, messageId: 'type' }],
      },
      {
        code: `
namespace JSX {
  export interface Element {
    type: string;
  }
  export interface IntrinsicElements {
    div: {};
  }
}
const fixture = <div />;
        `,
        errors: [{ data: { type: 'Element' }, messageId: 'type' }],
        languageOptions: {
          parserOptions: {
            ecmaFeatures: { jsx: true },
          },
        },
      },
    ],
    valid: [],
  });
});

describe('rule tester per-test relative tsconfigRootDir', () => {
  const testTsconfigRootDir = path.relative(
    process.cwd(),
    path.join(__dirname, 'fixtures/relative-tsconfig-root/fixture'),
  );

  new RuleTester({
    languageOptions: {
      parser,
      parserOptions: {
        project: './tsconfig.json',
        tsconfigRootDir: relativeTsconfigRootDir,
      },
    },
  }).run('per-test relative tsconfigRootDir', typeAwareRule, {
    invalid: [
      {
        code: 'const fixture: string = "fixture";',
        errors: [{ data: { type: 'string' }, messageId: 'type' }],
        filename: 'test-root-override.ts',
        languageOptions: {
          parserOptions: {
            tsconfigRootDir: testTsconfigRootDir,
          },
        },
      },
    ],
    valid: [],
  });
});

describe('rule tester nested type-aware filenames', () => {
  new RuleTester({
    defaultFilenames: {
      ts: 'fixture/file.ts',
      tsx: 'react.tsx',
    },
    languageOptions: {
      parser,
      parserOptions: {
        project: './tsconfig.json',
        tsconfigRootDir: relativeTsconfigRootDir,
      },
    },
  }).run('nested relative tsconfigRootDir', typeAwareRule, {
    invalid: [
      {
        code: 'const fixture: string = "fixture";',
        errors: [{ data: { type: 'string' }, messageId: 'type' }],
      },
    ],
    valid: [],
  });
});

describe('rule tester suggestion syntax error checks', () => {
  new RuleTester().run('verifies suggestion with absolute path', rule, {
    invalid: [
      {
        code: ';',
        errors: [
          {
            messageId: 'foo',
            suggestions: [{ messageId: 'createError', output: '//' }],
          },
        ],
        filename: '/an-absolute-path/foo.js',
      },
    ],
    valid: [],
  });

  new RuleTester().run('verifies suggestion with relative path', rule, {
    invalid: [
      {
        code: ';',
        errors: [
          {
            messageId: 'foo',
            suggestions: [{ messageId: 'createError', output: '//' }],
          },
        ],
        filename: '../foo.js',
      },
    ],
    valid: [],
  });

  new RuleTester().run('verifies suggestion with no path', rule, {
    invalid: [
      {
        code: ';',
        errors: [
          {
            messageId: 'foo',
            suggestions: [{ messageId: 'createError', output: '//' }],
          },
        ],
      },
    ],
    valid: [],
  });
});

describe('rule tester context.cwd', () => {
  const cwdRule = ESLintUtils.RuleCreator.withoutDocs({
    meta: {
      docs: {
        description: 'reports context.cwd',
      },
      fixable: 'code',
      hasSuggestions: true,
      messages: {
        cwd: 'cwd is {{cwd}}',
        fix: 'Fix',
      },
      schema: [],
      type: 'problem',
    },
    create: context => ({
      Program(node): void {
        if (node.body.length === 0) {
          if (context.cwd === path.parse(context.cwd).root) {
            throw new Error(
              `Unexpected filesystem root context.cwd: ${context.cwd}`,
            );
          }
          return;
        }
        context.report({
          data: { cwd: context.cwd },
          fix:
            node.body[0].type === AST_NODE_TYPES.ExpressionStatement
              ? fixer => fixer.replaceText(node, '')
              : null,
          messageId: 'cwd',
          node,
          suggest:
            node.body[0].type === AST_NODE_TYPES.EmptyStatement
              ? [
                  {
                    messageId: 'fix',
                    fix: fixer => fixer.replaceText(node, ''),
                  },
                ]
              : [],
        });
      },
    }),
  });

  const absoluteTsconfigRootDir = path.resolve(
    '/some/path/that/totally/exists/',
  );
  const resolvedRelativeTsconfigRootDir = path.resolve(relativeTsconfigRootDir);
  const perTestTsconfigRootDir = path.relative(
    process.cwd(),
    path.join(__dirname, 'fixtures/relative-tsconfig-root/fixture'),
  );
  const resolvedPerTestTsconfigRootDir = path.resolve(perTestTsconfigRootDir);

  new RuleTester().run('without tsconfigRootDir', cwdRule, {
    invalid: [
      {
        name: 'default filename',
        code: 'const a = 1;',
        errors: [{ data: { cwd: process.cwd() }, messageId: 'cwd' }],
      },
      {
        name: 'relative filename inside cwd',
        code: 'const a = 1;',
        errors: [{ data: { cwd: process.cwd() }, messageId: 'cwd' }],
        filename: 'nested/file.ts',
      },
      {
        name: 'absolute filename inside cwd',
        code: 'const a = 1;',
        errors: [{ data: { cwd: process.cwd() }, messageId: 'cwd' }],
        filename: path.join(process.cwd(), 'nested/file.ts'),
      },
      {
        name: 'absolute filename outside cwd',
        code: 'const a = 1;',
        errors: [{ data: { cwd: process.cwd() }, messageId: 'cwd' }],
        filename: '/an-absolute-path/foo.js',
      },
      {
        name: 'relative filename above cwd',
        code: 'const a = 1;',
        errors: [{ data: { cwd: process.cwd() }, messageId: 'cwd' }],
        filename: '../foo.js',
      },
      {
        name: 'non-normalized relative filename escaping cwd',
        code: 'const a = 1;',
        errors: [{ data: { cwd: process.cwd() }, messageId: 'cwd' }],
        filename: './../../escaped/cwd/file.ts',
      },
      {
        name: 'filename starting with double dots in cwd',
        code: 'const a = 1;',
        errors: [{ data: { cwd: process.cwd() }, messageId: 'cwd' }],
        filename: '..foo.ts',
      },
      {
        name: 'autofix with absolute filename outside cwd',
        code: 'foo;',
        errors: [{ data: { cwd: process.cwd() }, messageId: 'cwd' }],
        filename: '/an-absolute-path/foo.js',
        output: '',
      },
      {
        name: 'suggestion with absolute filename outside cwd',
        code: ';',
        errors: [
          {
            data: { cwd: process.cwd() },
            messageId: 'cwd',
            suggestions: [{ messageId: 'fix', output: '' }],
          },
        ],
        filename: '/an-absolute-path/foo.js',
      },
    ],
    valid: [],
  });

  new RuleTester({
    languageOptions: {
      parserOptions: {
        tsconfigRootDir: absoluteTsconfigRootDir,
      },
    },
  }).run('with absolute tsconfigRootDir', cwdRule, {
    invalid: [
      {
        name: 'default filename',
        code: 'const a = 1;',
        errors: [{ data: { cwd: absoluteTsconfigRootDir }, messageId: 'cwd' }],
      },
      {
        name: 'absolute filename outside tsconfigRootDir',
        code: 'const a = 1;',
        errors: [{ data: { cwd: absoluteTsconfigRootDir }, messageId: 'cwd' }],
        filename: '/an-absolute-path/foo.js',
      },
      {
        name: 'relative filename above tsconfigRootDir',
        code: 'const a = 1;',
        errors: [{ data: { cwd: absoluteTsconfigRootDir }, messageId: 'cwd' }],
        filename: '../foo.js',
      },
      {
        name: 'per-test tsconfigRootDir override with absolute filename',
        code: 'const a = 1;',
        errors: [
          { data: { cwd: resolvedPerTestTsconfigRootDir }, messageId: 'cwd' },
        ],
        filename: '/an-absolute-path/foo.js',
        languageOptions: {
          parserOptions: {
            tsconfigRootDir: perTestTsconfigRootDir,
          },
        },
      },
    ],
    valid: [],
  });

  new RuleTester({
    languageOptions: {
      parser,
      parserOptions: {
        project: './tsconfig.json',
        tsconfigRootDir: relativeTsconfigRootDir,
      },
    },
  }).run('with project and relative tsconfigRootDir', cwdRule, {
    invalid: [
      {
        name: 'default type-aware filename',
        code: 'const a = 1;',
        errors: [
          { data: { cwd: resolvedRelativeTsconfigRootDir }, messageId: 'cwd' },
        ],
      },
    ],
    valid: [],
  });
});
