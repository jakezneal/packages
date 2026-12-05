import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        include: ['test/**/*.test.ts'],
        globalSetup: ['test/setup/build-hola.ts'],
        testTimeout: 15_000,
    },
});
