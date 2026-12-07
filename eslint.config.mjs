import js from '@eslint/js';
import basic from '@jakezneal/eslint-config-basic';

/**
 * @see https://eslint.org/docs/latest/use/configure/configuration-files
 * @type {import("eslint").Linter.Config[]}
 */
const config = [
    {
        ignores: ['**/dist/**'],
    },
    ...basic,
    {
        files: ['*.mjs'],
        ...js.configs.recommended,
    },
    {
        files: ['**/*.{ts,tsx,mts,cts}'],
        rules: {
            // These formatting rules conflict with Prettier, and `import/extensions` conflicts with the TypeScript import style.
            'template-curly-spacing': 'off',
            indent: 'off',
            'operator-linebreak': 'off',
            quotes: 'off',
            'import/extensions': 'off',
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
