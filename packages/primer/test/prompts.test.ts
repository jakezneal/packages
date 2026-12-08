import { beforeEach, describe, expect, test, vi } from 'vitest';

const { text, confirm, multiselect, note } = vi.hoisted(() => ({
    text: vi.fn(),
    confirm: vi.fn(),
    multiselect: vi.fn(),
    note: vi.fn(),
}));

vi.mock('@jakezneal/cli-kit', () => ({ text, confirm, multiselect }));
vi.mock('@clack/prompts', () => ({ log: {}, note }));

import { promptForContext } from '../src/prompts';

const initial = {
    name: 'detected-app',
    description: 'a thing',
    purpose: 'Does a thing.',
    writingStyle: 'British English.',
    techStack: ['Vue', 'Zod'],
    ruleSets: ['zod' as const],
    layout: ['`src/`: the source'],
    commands: ['`make run`: start it'],
    projectEssentials: ['Essential.'],
    extraStopRules: [],
    toolingConfig: ['tsconfig.json'],
    baselineCommands: ['pnpm run test'],
    dodCommands: ['pnpm run build'],
    extraDoneChecks: ['It works.'],
    commits: ['Past tense.'],
    skills: [],
};

const answers = (...values: (string | undefined)[]): void => {
    for (const value of values) {
        text.mockResolvedValueOnce(value);
    }
};

beforeEach(() => {
    vi.resetAllMocks();
});

describe('promptForContext', () => {
    test('asks in order, with detected values as the initial values', async () => {
        confirm.mockResolvedValue(true);
        answers(
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
        );

        const context = await promptForContext({
            initial,
            availableSkills: [],
            skillsChosen: false,
            suggestedSkills: [],
        });

        const messages = text.mock.calls.map(([options]) => options.message);

        expect(messages[0]).toBe('Project name');
        expect(messages[1]).toMatch(/What is it/);
        expect(messages[2]).toBe('Tech stack (comma-separated)');
        expect(text.mock.calls[0]?.[0]).toMatchObject({
            initialValue: 'detected-app',
        });
        expect(text.mock.calls[2]?.[0]).toMatchObject({
            initialValue: 'Vue, Zod',
        });
        expect(context).toEqual(initial);
    });

    test('shows non-empty lists and asks to keep them', async () => {
        confirm.mockResolvedValue(true);
        answers(
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
        );

        await promptForContext({
            initial,
            availableSkills: [],
            skillsChosen: false,
            suggestedSkills: [],
        });

        expect(note).toHaveBeenCalledTimes(2);
        expect(confirm).toHaveBeenCalledTimes(2);
        expect(confirm.mock.calls[0]?.[0]).toMatchObject({
            message: 'Keep these?',
            initialValue: true,
        });
    });

    test('drops a list that is not kept, then adds items until an empty answer', async () => {
        confirm.mockResolvedValueOnce(false).mockResolvedValue(true);
        answers(undefined, undefined, undefined, 'New one', '', '', '');

        const context = await promptForContext({
            initial,
            availableSkills: [],
            skillsChosen: false,
            suggestedSkills: [],
        });

        expect(context.projectEssentials).toEqual(['New one']);
        expect(context.dodCommands).toEqual(['pnpm run build']);
    });

    test('splits the tech stack on commas', async () => {
        confirm.mockResolvedValue(true);
        answers(undefined, undefined, 'Go, Rust ,', '', '', '');

        const context = await promptForContext({
            initial,
            availableSkills: [],
            skillsChosen: false,
            suggestedSkills: [],
        });

        expect(context.techStack).toEqual(['Go', 'Rust']);
    });

    test('asks for skills only when some are available and none were chosen', async () => {
        confirm.mockResolvedValue(true);
        multiselect.mockResolvedValue(['a']);
        answers(
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
        );

        const none = await promptForContext({
            initial,
            availableSkills: [],
            skillsChosen: false,
            suggestedSkills: [],
        });

        expect(multiselect).not.toHaveBeenCalled();
        expect(none.skills).toEqual([]);

        answers(
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
        );

        const chosen = await promptForContext({
            initial: { ...initial, skills: ['b'] },
            availableSkills: ['a', 'b'],
            skillsChosen: true,
            suggestedSkills: [],
        });

        expect(multiselect).not.toHaveBeenCalled();
        expect(chosen.skills).toEqual(['b']);

        answers(
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
        );

        const picked = await promptForContext({
            initial,
            availableSkills: ['a', 'b'],
            skillsChosen: false,
            suggestedSkills: [],
        });

        expect(multiselect.mock.calls[0]?.[0]).toHaveProperty(
            'initialValues',
            [],
        );
        expect(picked.skills).toEqual(['a']);

        answers(
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
        );

        await promptForContext({
            initial,
            availableSkills: ['a', 'b'],
            skillsChosen: false,
            suggestedSkills: ['b'],
        });

        expect(multiselect.mock.calls[1]?.[0]).toHaveProperty('initialValues', [
            'b',
        ]);
    });
});
