import { afterEach, describe, expect, test } from 'vitest';
import {
    createProject,
    listFiles,
    removeProjects,
    runHola,
} from './helpers/hola-cli';

afterEach(removeProjects);

describe('--help', () => {
    test('lists the commands', () => {
        const project = createProject();

        const { exitCode, output } = runHola(project.dir, ['--help']);

        expect(exitCode).toBe(0);
        expect(output).toMatch(/^\s*`?init`?\s{2,}/m);
        expect(output).toMatch(/^\s*`?make:component`?\s{2,}/m);
        expect(output).toMatch(/^\s*`?config`?\s{2,}/m);
    });
});

describe('config loading', () => {
    const jsConfig = `/**
 * @type {import('@jakezneal/hola').HolaConfig}
 */
const config = {
    framework: 'react',
    prefix: 'Ext'
};

export default config;`;

    const tsConfig = `const config: { framework: 'react'; prefix: string } = {
    framework: 'react',
    prefix: 'Ext',
};

export default config;
`;

    test.each([
        ['.hola.config.js', jsConfig],
        [
            '.hola.config.mjs',
            "export default { framework: 'react', prefix: 'Ext' };\n",
        ],
        ['.hola.config.ts', tsConfig],
    ])('loads %s', (configFile, contents) => {
        const project = createProject({ files: { [configFile]: contents } });

        const shown = runHola(project.dir, ['config']);

        expect(shown.exitCode).toBe(0);
        expect(shown.output).toContain('"framework": "react"');
        expect(shown.output).toContain('"prefix": "Ext"');

        const made = runHola(project.dir, [
            'make:component',
            'ui/UserCard',
            '--skipConfirmation',
        ]);

        expect(made.exitCode).toBe(0);
        expect(listFiles(project.dir)).toEqual([
            'ui/ExtUserCard/ExtUserCard.tsx',
        ]);
    });
});

describe('T-36: exit codes', () => {
    test('config exits 1 when there is no config file', () => {
        const project = createProject();

        const { exitCode, output } = runHola(project.dir, ['config']);

        expect(exitCode).toBe(1);
        expect(output).toContain('No config file found');
    });
});
