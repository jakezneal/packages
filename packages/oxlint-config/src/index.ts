import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'oxlint';

// oxlint resolves relative jsPlugins paths against the root config file, not this one. The extension follows this file so the path works from src and from dist.
const plugin = fileURLToPath(
    new URL(`./plugin${extname(import.meta.url)}`, import.meta.url),
);

const config = defineConfig({
    plugins: ['typescript', 'unicorn', 'oxc', 'import'],
    categories: { correctness: 'warn' },
    jsPlugins: [plugin],
    rules: {
        curly: 'warn',
        eqeqeq: 'warn',
        'func-style': ['error', 'expression'],
        'no-alert': 'warn',
        'no-array-constructor': 'error',
        'no-cond-assign': 'warn',
        'no-console': 'warn',
        'no-debugger': 'warn',
        'no-duplicate-imports': ['warn', { allowSeparateTypeImports: true }],
        'no-else-return': ['warn', { allowElseIf: false }],
        'no-empty': 'warn',
        'no-empty-function': 'warn',
        'no-eval': 'error',
        'no-implicit-coercion': [
            'warn',
            {
                boolean: true,
                number: true,
                string: true,
                disallowTemplateShorthand: false,
            },
        ],
        'no-lonely-if': 'warn',
        'no-restricted-imports': ['error', 'lodash'],
        'no-sparse-arrays': 'warn',
        'no-template-curly-in-string': 'warn',
        'no-unneeded-ternary': 'warn',
        'no-unused-expressions': 'error',
        'no-unused-vars': 'error',
        'no-use-before-define': 'warn',
        'no-useless-return': 'warn',
        'no-var': 'error',
        'prefer-arrow-callback': 'warn',
        'prefer-const': 'error',
        'prefer-rest-params': 'error',
        'prefer-spread': 'error',
        'prefer-template': 'warn',
        yoda: ['warn', 'never', { exceptRange: true, onlyEquality: false }],
        'import/extensions': ['warn', 'always', { ignorePackages: true }],
        'typescript/ban-ts-comment': 'error',
        'typescript/explicit-module-boundary-types': 'error',
        'typescript/no-duplicate-enum-values': 'error',
        'typescript/no-empty-object-type': 'error',
        'typescript/no-explicit-any': 'error',
        'typescript/no-extra-non-null-assertion': 'error',
        'typescript/no-misused-new': 'error',
        'typescript/no-namespace': 'error',
        'typescript/no-non-null-asserted-optional-chain': 'error',
        'typescript/no-require-imports': 'error',
        'typescript/no-this-alias': 'error',
        'typescript/no-unnecessary-type-constraint': 'error',
        'typescript/no-unsafe-declaration-merging': 'error',
        'typescript/no-unsafe-function-type': 'error',
        'typescript/no-wrapper-object-types': 'error',
        'typescript/prefer-as-const': 'error',
        'typescript/prefer-namespace-keyword': 'error',
        'typescript/triple-slash-reference': 'error',
        'jakezneal/no-enum': 'error',
    },
});

export default config;
