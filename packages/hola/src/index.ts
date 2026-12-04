#!/usr/bin/env node

import { defineCommand, runMain } from 'citty';
import { readFileSync } from 'fs';

// A JSON import would make unbuild emit the build into dist/src
const holaPackage: unknown = JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf-8'),
);

const version =
    typeof holaPackage === 'object' &&
    holaPackage !== null &&
    'version' in holaPackage &&
    typeof holaPackage.version === 'string'
        ? holaPackage.version
        : undefined;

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
