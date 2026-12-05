import { ESLint, type Linter } from 'eslint';
import { describe, expect, test } from 'vitest';
import config from '../src';

const lint = async (
    code: string,
    filePath: string,
): Promise<Linter.LintMessage[]> => {
    const eslint = new ESLint({
        cwd: import.meta.dirname,
        overrideConfigFile: true,
        overrideConfig: [config],
    });
    const [result] = await eslint.lintText(code, { filePath });

    return result?.messages ?? [];
};

const cleanComponent = `<template>
    <p :id="id">{{ id }}</p>
</template>

<script setup lang="ts">
    const id: string = 'greeting';
</script>
`;

describe('eslint-config-vue', () => {
    test('every configured vue and vuejs-accessibility rule exists in the installed plugins', () => {
        const missing = Object.keys(config.rules ?? {}).filter((name) => {
            const [prefix, ...rest] = name.split('/');

            if (!prefix || rest.length === 0) {
                return false;
            }

            return !config.plugins?.[prefix]?.rules?.[rest.join('/')];
        });

        expect(missing).toEqual([]);
    });

    test('a clean component with a TypeScript script setup has no messages', async () => {
        expect(await lint(cleanComponent, 'UserCard.vue')).toEqual([]);
    });

    test('a long-form v-bind in the template is reported by vue/v-bind-style', async () => {
        const messages = await lint(
            cleanComponent.replace(':id=', 'v-bind:id='),
            'UserBadge.vue',
        );

        expect(messages.map(({ ruleId }) => ruleId)).toEqual([
            'vue/v-bind-style',
        ]);
    });
});
