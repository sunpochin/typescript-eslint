import * as parser from '@typescript-eslint/parser';
import { AST_NODE_TYPES, ESLintUtils } from '@typescript-eslint/utils';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as ts from 'typescript';

import { RuleTester } from '../src/RuleTester';

const tsconfigRootDir = path.join(__dirname, 'fixtures/relative-tsconfig-root');

const reportTargetTypeRule = ESLintUtils.RuleCreator.withoutDocs({
  create(context) {
    const services = ESLintUtils.getParserServices(context);
    const checker = services.program.getTypeChecker();

    return {
      VariableDeclarator(node): void {
        if (
          node.id.type !== AST_NODE_TYPES.Identifier ||
          node.id.name !== 'target'
        ) {
          return;
        }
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
  meta: {
    docs: {
      description: 'reports the inferred type of the target variable',
    },
    messages: {
      type: 'Type is {{type}}',
    },
    schema: [],
    type: 'problem',
  },
});

const reportJsxAttributeContextualTypeRule =
  ESLintUtils.RuleCreator.withoutDocs({
    create(context) {
      const services = ESLintUtils.getParserServices(context);
      const checker = services.program.getTypeChecker();

      return {
        JSXAttribute(node): void {
          const tsNode = services.esTreeNodeToTSNodeMap.get(node);
          if (
            !tsNode.initializer ||
            !ts.isJsxExpression(tsNode.initializer) ||
            !tsNode.initializer.expression
          ) {
            return;
          }
          const contextualType = checker.getContextualType(
            tsNode.initializer.expression,
          );
          context.report({
            data: {
              type: contextualType
                ? checker.typeToString(contextualType)
                : 'undefined',
            },
            messageId: 'contextualType',
            node,
          });
        },
      };
    },
    meta: {
      docs: {
        description: 'reports the contextual type of a JSX attribute value',
      },
      messages: {
        contextualType: 'Contextual type is {{type}}',
      },
      schema: [],
      type: 'problem',
    },
  });

describe.each([
  {
    name: 'project',
    parserOptions: {
      project: './tsconfig.json',
      tsconfigRootDir,
    },
  },
  {
    name: 'projectService',
    parserOptions: {
      projectService: true,
      tsconfigRootDir,
    },
  },
])('rule tester simulated file isolation ($name)', ({ parserOptions }) => {
  new RuleTester({
    languageOptions: {
      parser,
      parserOptions,
    },
  }).run(
    'does not leak declarations between file.ts and react.tsx',
    reportTargetTypeRule,
    {
      invalid: [
        {
          code: `
            declare const leakedFromTs: number;
            type O = { f: () => void };
            const target: O['f'] = () => {};
          `,
          errors: [{ data: { type: '() => void' }, messageId: 'type' }],
        },
        {
          code: `
            type O = { func: () => string };
            const target: O['func'] = () => 'ok';
          `,
          errors: [{ data: { type: '() => string' }, messageId: 'type' }],
          languageOptions: {
            parserOptions: {
              ecmaFeatures: { jsx: true },
            },
          },
        },
        {
          code: `
            declare const leakedFromTsx: boolean;
            const target = leakedFromTs;
          `,
          errors: [{ data: { type: 'any' }, messageId: 'type' }],
          languageOptions: {
            parserOptions: {
              ecmaFeatures: { jsx: true },
            },
          },
        },
        {
          code: `
            const target = leakedFromTsx;
          `,
          errors: [{ data: { type: 'any' }, messageId: 'type' }],
        },
      ],
      valid: [],
    },
  );

  new RuleTester({
    languageOptions: {
      parser,
      parserOptions,
    },
  }).run(
    'preserves JSX attribute contextual type after conflicting type alias in file.ts',
    reportJsxAttributeContextualTypeRule,
    {
      invalid: [
        {
          code: `
            namespace JSX {
              export interface Element {
                type: string;
              }
              export interface IntrinsicElements {}
            }
            type O = { func: () => void };
            const g = async () => 'foo';
            const Component = (obj: O) => null;
            <Component func={g} />;
          `,
          errors: [
            { data: { type: '() => void' }, messageId: 'contextualType' },
          ],
          languageOptions: {
            parserOptions: {
              ecmaFeatures: { jsx: true },
            },
          },
        },
      ],
      valid: [
        {
          code: `
            type O = { f: () => void };
            const o: O = { f: async () => 'foo' };
          `,
        },
      ],
    },
  );

  new RuleTester({
    languageOptions: {
      parser,
      parserOptions,
    },
  }).run(
    'does not leak declarations across script and module sourceTypes or custom filenames',
    reportTargetTypeRule,
    {
      invalid: [
        {
          code: `
            type Shared = number;
            const target: Shared = 1;
          `,
          errors: [{ data: { type: 'number' }, messageId: 'type' }],
          languageOptions: {
            parserOptions: {
              sourceType: 'script',
            },
          },
        },
        {
          code: `
            type Shared = string;
            const target: Shared = 'ok';
          `,
          errors: [{ data: { type: 'string' }, messageId: 'type' }],
          languageOptions: {
            parserOptions: {
              ecmaFeatures: { jsx: true },
              sourceType: 'module',
            },
          },
        },
        {
          code: `
            declare const sharedFromFixture: boolean;
            type Shared = boolean;
            const target: Shared = sharedFromFixture;
          `,
          errors: [{ data: { type: 'boolean' }, messageId: 'type' }],
          filename: 'fixture/file.ts',
          languageOptions: {
            parserOptions: {
              sourceType: 'script',
            },
          },
        },
        {
          code: `
            const target = sharedFromFixture;
          `,
          errors: [{ data: { type: 'any' }, messageId: 'type' }],
        },
      ],
      valid: [],
    },
  );
});

describe('rule tester simulated file isolation across separate RuleTester instances', () => {
  new RuleTester({
    languageOptions: {
      parser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir,
      },
    },
  }).run('first tester writes to file.ts', reportTargetTypeRule, {
    invalid: [
      {
        code: `
          declare const leakedAcrossTesters: number;
          const target = leakedAcrossTesters;
        `,
        errors: [{ data: { type: 'number' }, messageId: 'type' }],
      },
    ],
    valid: [],
  });

  new RuleTester({
    languageOptions: {
      parser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir,
      },
    },
  }).run(
    'second tester reads from react.tsx without leakage',
    reportTargetTypeRule,
    {
      invalid: [
        {
          code: `
            const target = leakedAcrossTesters;
          `,
          errors: [{ data: { type: 'any' }, messageId: 'type' }],
          languageOptions: {
            parserOptions: {
              ecmaFeatures: { jsx: true },
            },
          },
        },
      ],
      valid: [],
    },
  );
});

describe('rule tester simulated file isolation restores non-empty fixture files on disk', () => {
  const tempDir = fs.mkdtempSync(
    path.join(os.tmpdir(), 'ts-eslint-rule-tester-isolation-'),
  );
  fs.writeFileSync(
    path.join(tempDir, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: { strict: true },
      include: ['file.ts', 'ambient.d.ts'],
    }),
  );
  fs.writeFileSync(path.join(tempDir, 'file.ts'), '');
  fs.writeFileSync(
    path.join(tempDir, 'ambient.d.ts'),
    'declare const fromDiskFixture: string;\n',
  );

  new RuleTester({
    languageOptions: {
      parser,
      parserOptions: {
        project: './tsconfig.json',
        tsconfigRootDir: tempDir,
      },
    },
  }).run(
    'restores on-disk fixture contents after overriding filename',
    reportTargetTypeRule,
    {
      invalid: [
        {
          code: `
            declare const temporaryAmbient: number;
            const target = temporaryAmbient;
          `,
          errors: [{ data: { type: 'number' }, messageId: 'type' }],
          filename: 'ambient.d.ts',
        },
        {
          code: `
            const target = fromDiskFixture;
          `,
          errors: [{ data: { type: 'string' }, messageId: 'type' }],
        },
        {
          code: `
            const target = temporaryAmbient;
          `,
          errors: [{ data: { type: 'any' }, messageId: 'type' }],
        },
      ],
      valid: [],
    },
  );

  afterAll(() => {
    fs.rmSync(tempDir, { force: true, recursive: true });
  });
});

describe('rule tester simulated file isolation with allowDefaultProject virtual files', () => {
  new RuleTester({
    languageOptions: {
      parser,
      parserOptions: {
        projectService: {
          allowDefaultProject: ['virtual-*.ts*'],
        },
        tsconfigRootDir,
      },
    },
  }).run(
    'handles virtual files that do not exist on disk',
    reportTargetTypeRule,
    {
      invalid: [
        {
          code: `
            declare const virtualOnly: number;
            const target = virtualOnly;
          `,
          errors: [{ data: { type: 'number' }, messageId: 'type' }],
          filename: 'virtual-a.ts',
        },
        {
          code: `
            const target = virtualOnly;
          `,
          errors: [{ data: { type: 'any' }, messageId: 'type' }],
          filename: 'virtual-b.tsx',
          languageOptions: {
            parserOptions: {
              ecmaFeatures: { jsx: true },
            },
          },
        },
      ],
      valid: [],
    },
  );
});
