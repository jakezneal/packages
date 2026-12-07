import basic from '@jakezneal/eslint-config-basic';
import { ESLint, type Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, test } from 'vitest';
import config from '../src';

const lint = async (
    code: string,
    filePath: string,
    extra: Linter.Config[] = [],
): Promise<Linter.LintMessage[]> => {
    const eslint = new ESLint({
        cwd: import.meta.dirname,
        overrideConfigFile: true,
        overrideConfig: [...config, ...extra],
    });
    const [result] = await eslint.lintText(code, { filePath });

    return result?.messages ?? [];
};

const ruleIds = (messages: Linter.LintMessage[]): (string | null)[] =>
    messages.map(({ ruleId }) => ruleId);

const component = (script: string, attributes = 'setup lang="ts"'): string =>
    `<template>
    <p :id="id">{{ id }}</p>
</template>

<script${attributes ? ` ${attributes}` : ''}>
${script
    .split('\n')
    .map((line) => (line ? `    ${line}` : line))
    .join('\n')}
</script>
`;

const cleanScript = "const id: string = 'greeting';";

const vueConfig = config.at(-1);

describe('eslint-config-vue', () => {
    test("is basic's configs, each also matching .vue files, then the Vue config", () => {
        expect(Array.isArray(config)).toBe(true);
        expect(vueConfig?.files).toEqual(['**/*.vue']);
        expect(
            config
                .slice(0, -1)
                .every(({ files }) => files?.includes('**/*.vue')),
        ).toBe(true);
        expect(
            config
                .slice(0, -1)
                .every(({ files }) => files?.includes('**/*.{ts,tsx,mts,cts}')),
        ).toBe(true);
        expect(config).toHaveLength(basic.length + 1);
        expect(
            config
                .slice(0, -1)
                .every(
                    (mapped, index) =>
                        mapped.plugins === basic[index]?.plugins &&
                        mapped.languageOptions ===
                            basic[index]?.languageOptions,
                ),
        ).toBe(true);
    });

    test('every configured vue and vuejs-accessibility rule exists in the installed plugins', () => {
        const missing = Object.keys(vueConfig?.rules ?? {}).filter((name) => {
            const [prefix, ...rest] = name.split('/');

            if (!prefix || rest.length === 0) {
                return false;
            }

            return !vueConfig?.plugins?.[prefix]?.rules?.[rest.join('/')];
        });

        expect(missing).toEqual([]);
    });

    test('a clean component with a TypeScript script setup has no messages', async () => {
        expect(await lint(component(cleanScript), 'UserCard.vue')).toEqual([]);
    });

    test('a long-form v-bind in the template is reported by vue/v-bind-style', async () => {
        const messages = await lint(
            component(cleanScript).replace(':id=', 'v-bind:id='),
            'UserBadge.vue',
        );

        expect(ruleIds(messages)).toEqual(['vue/v-bind-style']);
    });

    test('a script block without lang="ts" is parsed as TypeScript and gets a vue/block-lang error', async () => {
        for (const attributes of ['setup', 'setup lang="js"']) {
            const messages = await lint(
                component(cleanScript, attributes),
                'UserCard.vue',
            );

            expect(messages.some(({ fatal }) => fatal)).toBe(false);
            expect(ruleIds(messages)).toEqual(['vue/block-lang']);
            expect(messages[0]?.severity).toBe(2);
        }
    });

    test('a plain Options API script without lang gets vue/block-lang and explicit-module-boundary-types', async () => {
        const messages = await lint(
            component(
                'export default {\n    data() {\n        return { id: 1 };\n    },\n};',
                '',
            ),
            'UserCard.vue',
        );
        expect(ruleIds(messages)).toEqual([
            'vue/block-lang',
            '@typescript-eslint/explicit-module-boundary-types',
        ]);
    });

    test('TypeScript in a template expression parses', async () => {
        const code = component(cleanScript).replace(
            '{{ id }}',
            '{{ (id as string).length }}',
        );

        expect(await lint(code, 'UserCard.vue')).toEqual([]);
    });

    test('an enum gets the enum ban, and its members are not reported as unused', async () => {
        const messages = await lint(
            component(
                [
                    "enum Size { Small = 'small', Large = 'large' }",
                    cleanScript,
                    'console.info(Size.Small);',
                ].join('\n'),
            ),
            'UserCard.vue',
        );

        expect(ruleIds(messages)).toEqual([
            'no-restricted-syntax',
            'no-console',
        ]);
        expect(messages[0]?.severity).toBe(2);
        expect(messages[0]?.message).toContain('as const');
    });

    test('any gets @typescript-eslint/no-explicit-any', async () => {
        const messages = await lint(
            component(
                `${cleanScript}\nconst value: any = id;\nconsole.info(value);`,
            ),
            'UserCard.vue',
        );

        expect(ruleIds(messages)).toContain(
            '@typescript-eslint/no-explicit-any',
        );
    });

    test('a function declaration gets func-style', async () => {
        const messages = await lint(
            component(
                `${cleanScript}\nfunction greet(): string {\n    return id;\n}\ngreet();`,
            ),
            'UserCard.vue',
        );

        expect(ruleIds(messages)).toEqual(['func-style']);
    });

    test('typescript-eslint recommended applies', async () => {
        const messages = await lint(
            component(
                `${cleanScript}\nvar count = 1;\nconsole.info(count);\nconst unused = 2;`,
            ),
            'UserCard.vue',
        );

        expect(
            messages.map(({ ruleId, severity }) => [ruleId, severity]),
        ).toEqual([
            ['no-var', 2],
            ['no-console', 1],
            ['@typescript-eslint/no-unused-vars', 2],
        ]);
    });

    test('an Options API component wrapped in defineComponent gets no explicit-module-boundary-types error', async () => {
        const script = `import { defineComponent } from 'vue';

export default defineComponent({
    name: 'user-card',
    props: {
        id: { type: String, required: true },
    },
    data() {
        return { count: 0 };
    },
    computed: {
        double() {
            return this.count * 2;
        },
    },
    methods: {
        increment(step) {
            this.count += step;
        },
    },
});`;

        expect(
            await lint(component(script, 'lang="ts"'), 'UserCard.vue'),
        ).toEqual([]);
    });

    test('T-23 patterns get no unused-variable report, and real unused bindings are reported once', async () => {
        const script = `import { ref } from 'vue';
import { computed } from 'vue';

type Handler = (event: MouseEvent) => void;

const emit = defineEmits<{
    (e: 'change', id: number): void;
}>();
const onClick: Handler = () => emit('change', 1);
const unused = ref(0);
const id: string = 'greeting';
console.info(onClick);`;
        const messages = await lint(component(script), 'UserCard.vue');

        expect(ruleIds(messages)).toEqual([
            'no-duplicate-imports',
            '@typescript-eslint/no-unused-vars',
            '@typescript-eslint/no-unused-vars',
            'no-console',
        ]);
        expect(messages[1]?.message).toContain("'computed'");
        expect(messages[2]?.message).toContain("'unused'");
    });

    test('import type next to a value import is not a duplicate, two value imports are', async () => {
        const typeImport = `import type { Ref } from 'vue';
import { ref } from 'vue';

const id: Ref<string> = ref('greeting');`;
        const valueImports = `import { ref } from 'vue';
import { computed } from 'vue';

const id = computed(() => ref('greeting').value);`;

        expect(await lint(component(typeImport), 'UserCard.vue')).toEqual([]);
        expect(
            ruleIds(await lint(component(valueImports), 'UserCard.vue')),
        ).toEqual(['no-duplicate-imports']);
    });

    test('adding tseslint.configs.strict before or after the config loads without a plugin error', async () => {
        await expect(
            lint(
                "export const greeting: string = 'hello';\n",
                'clean.ts',
                tseslint.configs.strict,
            ),
        ).resolves.toEqual([]);

        const eslint = new ESLint({
            cwd: import.meta.dirname,
            overrideConfigFile: true,
            overrideConfig: [...tseslint.configs.strict, ...config],
        });
        const [result] = await eslint.lintText(
            component(
                `${cleanScript}\nconst size = id!.length;\nconsole.info(size);`,
            ),
            { filePath: 'UserCard.vue' },
        );

        expect(ruleIds(result?.messages ?? [])).toEqual([
            '@typescript-eslint/no-non-null-assertion',
            'no-console',
        ]);
    });

    test("a TypeScript file gets basic's rules", async () => {
        expect(
            ruleIds(
                await lint("export enum Size { Small = 'small' }\n", 'size.ts'),
            ),
        ).toEqual(['no-restricted-syntax']);
    });

    test('a JavaScript config file lints with no messages', async () => {
        expect(
            await lint(
                "import vue from '@jakezneal/eslint-config-vue';\n\nexport default vue;\n",
                'eslint.config.mjs',
            ),
        ).toEqual([]);
    });
});
