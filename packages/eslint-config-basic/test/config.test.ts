import { ESLint, type Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, test } from 'vitest';
import config from '../src';

const createEslint = (extra: Linter.Config[] = []): ESLint =>
    new ESLint({
        cwd: import.meta.dirname,
        overrideConfigFile: true,
        overrideConfig: [...config, ...extra],
    });

const lint = async (
    code: string,
    filePath: string,
    extra: Linter.Config[] = [],
): Promise<Linter.LintMessage[]> => {
    const [result] = await createEslint(extra).lintText(code, { filePath });

    return result?.messages ?? [];
};

const ruleIds = (messages: Linter.LintMessage[]): (string | null)[] =>
    messages.map(({ ruleId }) => ruleId);

describe('eslint-config-basic', () => {
    describe('files', () => {
        test.each(['clean.ts', 'clean.mts', 'clean.cts'])(
            'lints %s with no parsing errors',
            async (filePath) => {
                expect(
                    await lint(
                        "export const greeting: string = 'hello';\n",
                        filePath,
                    ),
                ).toEqual([]);
            },
        );

        test('lints a .tsx file with JSX', async () => {
            expect(
                await lint(
                    'export const Greeting = (): unknown => <p>hello</p>;\n',
                    'Greeting.tsx',
                ),
            ).toEqual([]);
        });

        test.each(['file.js', 'file.mjs', 'file.cjs'])(
            'does not apply any rule to %s',
            async (filePath) => {
                const messages = await lint(
                    'const same = (a, b) => a == b;\nfunction f() {}\nconsole.log(f, same);\n',
                    filePath,
                );

                expect(messages).toEqual([]);
            },
        );

        test('does not match a .vue file', async () => {
            expect(
                await createEslint().calculateConfigForFile('Component.vue'),
            ).toBeUndefined();
        });

        test('every exported object has files', () => {
            for (const entry of config) {
                expect(entry.files).toBeDefined();
            }
        });
    });

    describe('enum ban', () => {
        test('reports enum and const enum with the as const message', async () => {
            const messages = await lint(
                'enum A {\n    X,\n}\nconst enum B {\n    Y,\n}\nexport { A, B };\n',
                'enums.ts',
            );

            expect(ruleIds(messages)).toEqual([
                'no-restricted-syntax',
                'no-restricted-syntax',
            ]);

            for (const { severity, message } of messages) {
                expect(severity).toBe(2);
                expect(message).toContain('as const');
                expect(message).toContain('<Name>Type');
            }
        });

        test('allows an as const object with a derived union', async () => {
            const code = `export const Status = {
    Open: 'open',
} as const;
export type StatusType = (typeof Status)[keyof typeof Status];
`;

            expect(await lint(code, 'status.ts')).toEqual([]);
        });
    });

    describe('func-style', () => {
        test.each([
            ['a local declaration', 'function f(): void {}\nf();\n'],
            ['an exported declaration', 'export function f(): void {}\n'],
        ])('reports %s', async (_name, code) => {
            const messages = await lint(code, 'declaration.ts');

            expect(
                messages.filter(({ ruleId }) => ruleId === 'func-style'),
            ).toMatchObject([{ message: 'Expected a function expression.' }]);
        });

        test.each([
            ['an arrow', 'export const f = (): void => {};\n'],
            [
                'a function expression',
                'export const f = function (): void {};\n',
            ],
            [
                'export default function',
                'export default function (): void {}\n',
            ],
            [
                'exported overloads',
                'export function f(a: string): string;\nexport function f(a: number): number;\nexport function f(a: unknown): unknown {\n    return a;\n}\n',
            ],
            [
                'local overloads',
                'function f(a: string): string;\nfunction f(a: number): number;\nfunction f(a: unknown): unknown {\n    return a;\n}\nf(1);\n',
            ],
        ])('allows %s', async (_name, code) => {
            const messages = await lint(code, 'allowed.ts');

            expect(ruleIds(messages)).not.toContain('func-style');
        });
    });

    describe('typescript-eslint rules', () => {
        test('reports any', async () => {
            const messages = await lint(
                'export const value: any = 1;\n',
                'any.ts',
            );

            expect(ruleIds(messages)).toEqual([
                '@typescript-eslint/no-explicit-any',
            ]);
        });

        test.each([
            ['no return type', 'export const f = () => 1;\n'],
            [
                'an untyped parameter',
                'export const f = (a): number => 1 + a;\n',
            ],
        ])('reports an exported function with %s', async (_name, code) => {
            const messages = await lint(code, 'boundary.ts');

            expect(ruleIds(messages)).toContain(
                '@typescript-eslint/explicit-module-boundary-types',
            );
        });

        test('allows a non-exported function with no return type', async () => {
            const messages = await lint(
                'const f = () => 1;\nexport const value: number = f();\n',
                'internal.ts',
            );

            expect(messages).toEqual([]);
        });
    });

    describe('typescript-eslint recommended', () => {
        test('reports an unused variable once, as the typescript-eslint rule', async () => {
            const messages = await lint('const unused = 1;\n', 'unused.ts');

            expect(ruleIds(messages)).toEqual([
                '@typescript-eslint/no-unused-vars',
            ]);
        });

        test('allows import type next to a value import from the same module', async () => {
            const code = `import { ESLint } from 'eslint';
import type { Linter } from 'eslint';

export const instance: ESLint = new ESLint();
export type Config = Linter.Config;
`;

            expect(await lint(code, 'imports.ts')).toEqual([]);
        });

        test('reports two value imports from the same module', async () => {
            const code = `import { ESLint } from 'eslint';
import { Linter } from 'eslint';

export const values: unknown[] = [ESLint, Linter];
`;

            expect(ruleIds(await lint(code, 'imports.ts'))).toEqual([
                'no-duplicate-imports',
            ]);
        });
    });

    describe('consumer configs after basic', () => {
        test('loads typescript-eslint strict', async () => {
            const messages = await lint(
                "export const greeting: string = 'hello';\n",
                'strict.ts',
                tseslint.configs.strict,
            );

            expect(messages).toEqual([]);
        });

        test('a bare typescript-eslint rules object does not crash on a .ts file', async () => {
            const messages = await lint(
                'export const count: number = 1;\n',
                'bare.ts',
                [
                    {
                        rules: {
                            '@typescript-eslint/no-inferrable-types': 'error',
                        },
                    },
                ],
            );

            expect(ruleIds(messages)).toEqual([
                '@typescript-eslint/no-inferrable-types',
            ]);
        });
    });
});
