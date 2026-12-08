import config from '@jakezneal/oxlint-config';
import { defineConfig } from 'oxlint';

export default defineConfig({
    extends: [config],
    ignorePatterns: ['**/dist/**'],
    rules: {
        // Extensionless TypeScript imports are the house style, which import/extensions would flag.
        'import/extensions': 'off',
    },
    overrides: [
        {
            files: ['packages/hola/src/**', 'scripts/**'],
            rules: {
                'no-console': 'off',
            },
        },
    ],
});
