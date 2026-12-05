import basic from '@jakezneal/eslint-config-basic';
import tseslint from 'typescript-eslint';

const sourceFiles = ['**/*.{ts,mts,cts,js,mjs,cjs}'];

/**
 * @see https://eslint.org/docs/latest/use/configure/configuration-files
 * @type {import("eslint").Linter.Config[]}
 */
const config = [
    {
        ignores: ['**/dist/**', 'packages/hola/playground/**'],
    },
    {
        ...basic,
        files: sourceFiles,
        languageOptions: {
            parser: tseslint.parser,
        },
    },
    ...tseslint.configs.recommended,
    {
        files: sourceFiles,
        rules: {
            // These formatting rules conflict with Prettier, and `import/extensions` conflicts with the TypeScript import style.
            'template-curly-spacing': 'off',
            indent: 'off',
            'operator-linebreak': 'off',
            quotes: 'off',
            'import/extensions': 'off',
            // The core rule false-positives on TypeScript syntax; the typescript-eslint rule replaces it.
            'no-unused-vars': 'off',
        },
    },
    {
        files: ['**/*.{ts,mts,cts}'],
        rules: {
            '@typescript-eslint/explicit-module-boundary-types': 'error',
        },
    },
    {
        files: ['packages/hola/src/**', 'scripts/**'],
        rules: {
            'no-console': 'off',
        },
    },
];

export default config;
