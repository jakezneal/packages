import type { Linter } from 'eslint';
// @ts-expect-error -- eslint-plugin-i ships no type declarations
import * as pluginImport from 'eslint-plugin-i';
import tseslint from 'typescript-eslint';

const typescriptFiles = ['**/*.{ts,tsx,mts,cts}'];

const rules = {
    name: '@jakezneal/eslint-config-basic/rules',
    files: typescriptFiles,
    plugins: {
        '@typescript-eslint': tseslint.plugin,
        import: pluginImport,
    },
    rules: {
        'arrow-parens': [1, 'always'],
        'arrow-spacing': [
            1,
            {
                before: true,
                after: true,
            },
        ],
        'comma-dangle': [1, 'always-multiline'],
        curly: [1],
        'dot-location': [1, 'property'],
        'dot-notation': [1],
        'eol-last': [1, 'always'],
        'func-style': ['error', 'expression'],
        eqeqeq: [1],
        indent: [
            1,
            4,
            {
                SwitchCase: 1,
                flatTernaryExpressions: false,
                offsetTernaryExpressions: false,
                ignoreComments: false,
            },
        ],
        'key-spacing': [1],
        'no-alert': [1],
        'no-cond-assign': [1],
        'no-console': [1],
        'no-debugger': [1],
        'no-duplicate-imports': [1, { allowSeparateTypeImports: true }],
        'no-else-return': [
            1,
            {
                allowElseIf: false,
            },
        ],
        'no-empty': [1],
        'no-empty-function': [1],
        'no-eval': [2],
        'no-floating-decimal': [1],
        'no-implicit-coercion': [
            1,
            {
                boolean: true,
                number: true,
                string: true,
                disallowTemplateShorthand: false,
            },
        ],
        'no-lonely-if': [1],
        'no-mixed-spaces-and-tabs': [1],
        'no-multiple-empty-lines': [
            1,
            {
                max: 1,
                maxEOF: 1,
                maxBOF: 1,
            },
        ],
        'no-restricted-imports': ['error', 'lodash'],
        'no-sparse-arrays': [1],
        'no-template-curly-in-string': [1],
        'no-unneeded-ternary': [1],
        'no-unused-vars': [1],
        'no-use-before-define': [1],
        'no-useless-return': [1],
        'no-var': [1],
        'operator-linebreak': [1, 'before'],
        'prefer-arrow-callback': [1],
        'prefer-const': [1],
        'prefer-template': [1],
        quotes: [1, 'single'],
        semi: [1, 'always'],
        'space-before-function-paren': [
            1,
            {
                anonymous: 'never',
                named: 'never',
                asyncArrow: 'always',
            },
        ],
        'template-curly-spacing': [1, 'always'],
        yoda: [
            1,
            'never',
            {
                exceptRange: true,
                onlyEquality: false,
            },
        ],
        'import/extensions': [
            1,
            'always',
            {
                ignorePackages: true,
            },
        ],
    },
} satisfies Linter.Config;

const typescript = {
    name: '@jakezneal/eslint-config-basic/typescript',
    files: typescriptFiles,
    rules: {
        'no-restricted-syntax': [
            'error',
            {
                selector: 'TSEnumDeclaration',
                message:
                    'Use an `as const` object with a derived `<Name>Type` union instead of an enum.',
            },
        ],
        '@typescript-eslint/no-explicit-any': 'error',
        '@typescript-eslint/explicit-module-boundary-types': 'error',
    },
} satisfies Linter.Config;

const config: Linter.Config[] = [
    rules,
    ...tseslint.configs.recommended.map((recommended): Linter.Config => ({
        ...recommended,
        files: typescriptFiles,
    })),
    typescript,
];

export default config;
