import { afterEach, describe, expect, test } from 'vitest';
import {
    createProject,
    listFiles,
    removeProjects,
    runHola,
} from './helpers/hola-cli';

afterEach(removeProjects);

const run = (
    path: string,
    config: Record<string, unknown>,
    flags: string[] = [],
): ReturnType<typeof runHola> & { dir: string } => {
    const project = createProject({
        config: {
            framework: 'vue',
            features: { storybook: true, tests: true },
            ...config,
        },
    });

    return {
        dir: project.dir,
        ...runHola(project.dir, [
            'make:component',
            path,
            '--skipConfirmation',
            ...flags,
        ]),
    };
};

describe('two-word name rule', () => {
    test.each([
        ['Alert', {}, []],
        ['userCard', {}, []],
        ['Alert', { prefix: 'Ext' }, ['--skipPrefix']],
    ])('rejects %s (config %j, flags %j)', (path, config, flags) => {
        const { dir, exitCode, output } = run(path, config, flags);

        expect(exitCode).toBe(1);
        expect(output).toContain(
            'Component names should be at least two words',
        );
        expect(listFiles(dir)).toEqual([]);
    });

    test('accepts a one-word name when the config has a prefix', () => {
        const { dir, exitCode } = run('Alert', { prefix: 'Ext' });

        expect(exitCode).toBe(0);
        expect(listFiles(dir)).toEqual([
            'ExtAlert/ExtAlert.spec.ts',
            'ExtAlert/ExtAlert.stories.ts',
            'ExtAlert/ExtAlert.vue',
        ]);
    });

    test('accepts a two-word name with no prefix', () => {
        const { dir, exitCode } = run('UserCard', {});

        expect(exitCode).toBe(0);
        expect(listFiles(dir)).toContain('UserCard/UserCard.vue');
    });
});
