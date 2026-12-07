import vue from '@jakezneal/eslint-config-vue';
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
        overrideConfig: config,
    });
    const [result] = await eslint.lintText(code, { filePath });

    return result?.messages ?? [];
};

describe('eslint-config', () => {
    test('re-exports the Vue config', () => {
        expect(config).toBe(vue);
    });

    test('lints a clean JavaScript file with no messages', async () => {
        expect(
            await lint("export const greeting = 'hello';\n", 'clean.js'),
        ).toEqual([]);
    });

    test('lints a clean TypeScript file with no messages', async () => {
        expect(
            await lint(
                "export const greeting: string = 'hello';\n",
                'clean.ts',
            ),
        ).toEqual([]);
    });

    test('lints a clean Vue component with no messages', async () => {
        const component = `<template>
    <p :id="id">{{ id }}</p>
</template>

<script setup lang="ts">
    const id: string = 'greeting';
</script>
`;

        expect(await lint(component, 'UserCard.vue')).toEqual([]);
    });

    test('reports vue/v-bind-style for a long-form v-bind in a Vue component', async () => {
        const component = `<template>
    <p v-bind:id="id">{{ id }}</p>
</template>

<script setup lang="ts">
    const id: string = 'greeting';
</script>
`;
        const messages = await lint(component, 'UserBadge.vue');

        expect(messages.map(({ ruleId }) => ruleId)).toEqual([
            'vue/v-bind-style',
        ]);
    });
});
