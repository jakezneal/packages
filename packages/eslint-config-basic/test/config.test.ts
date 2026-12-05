import { ESLint, type Linter } from 'eslint';
import { describe, expect, test } from 'vitest';
import config from '../src';

const lint = async (code: string): Promise<Linter.LintMessage[]> => {
    const eslint = new ESLint({
        cwd: import.meta.dirname,
        overrideConfigFile: true,
        overrideConfig: [config],
    });
    const [result] = await eslint.lintText(code, { filePath: 'sample.js' });

    return result?.messages ?? [];
};

describe('eslint-config-basic', () => {
    test('a clean JavaScript file has no messages', async () => {
        expect(await lint("export const greeting = 'hello';\n")).toEqual([]);
    });

    test('loose equality is reported by eqeqeq', async () => {
        const messages = await lint('export const same = (a, b) => a == b;\n');

        expect(messages.map(({ ruleId }) => ruleId)).toEqual(['eqeqeq']);
    });
});
