import config from '@jakezneal/oxlint-config';
import { defineConfig } from 'oxlint';

export default defineConfig({
    extends: [config],
    ignorePatterns: ['**/dist/**'],
    overrides: [
        {
            files: ['packages/hola/src/**', 'scripts/**'],
            rules: {
                'no-console': 'off',
            },
        },
    ],
});
