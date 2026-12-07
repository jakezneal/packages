#!/usr/bin/env node

import { readPackageVersion } from '@jakezneal/cli-kit';
import { defineCommand, runMain } from 'citty';

const version = readPackageVersion(new URL('../package.json', import.meta.url));

const main = defineCommand({
    meta: {
        name: 'hola',
        version,
        description: '👋 Hola',
    },

    subCommands: {
        init: () => import('./commands/init').then((r) => r.default),
        'make:component': () =>
            import('./commands/make-component').then((r) => r.default),
        config: () => import('./commands/config').then((r) => r.default),
    },
});

runMain(main);

// Export types
export type { TemplateData as MakeComponentTemplateData } from './commands/make-component/types';
export type { HolaConfig } from './types';
