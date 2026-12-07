import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const { clackText, clackMultiselect } = vi.hoisted(() => ({
    clackText: vi.fn(),
    clackMultiselect: vi.fn(),
}));

vi.mock('@clack/prompts', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@clack/prompts')>()),
    text: clackText,
    multiselect: clackMultiselect,
}));

import { CANCEL_SYMBOL } from '@clack/prompts';

import {
    PROMPT_CANCELLED,
    PROMPT_NEEDS_TERMINAL,
    multiselect,
    text,
} from '../src/prompts';

describe('text', () => {
    const isTTY = process.stdin.isTTY;

    beforeEach(() => {
        process.stdin.isTTY = true;
    });

    afterEach(() => {
        process.stdin.isTTY = isTTY;
        clackText.mockReset();
    });

    test('resolves undefined when nothing was typed', async () => {
        clackText.mockResolvedValue('');

        await expect(
            text({ message: 'Prefix', withoutTerminal: 'needs a terminal' }),
        ).resolves.toBeUndefined();
    });

    test('passes a typed value through unchanged', async () => {
        clackText.mockResolvedValue('Ext');

        await expect(
            text({ message: 'Prefix', withoutTerminal: 'needs a terminal' }),
        ).resolves.toBe('Ext');
    });

    test('throws a PROMPT_CANCELLED error when the prompt is cancelled', async () => {
        clackText.mockResolvedValue(CANCEL_SYMBOL);

        await expect(
            text({ message: 'Prefix', withoutTerminal: 'needs a terminal' }),
        ).rejects.toMatchObject({ name: PROMPT_CANCELLED });
    });
});

describe('multiselect', () => {
    const isTTY = process.stdin.isTTY;

    const options = [
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
    ];

    afterEach(() => {
        process.stdin.isTTY = isTTY;
        clackMultiselect.mockReset();
    });

    test('resolves the chosen values', async () => {
        process.stdin.isTTY = true;
        clackMultiselect.mockResolvedValue(['b']);

        await expect(
            multiselect({
                message: 'Skills',
                options,
                withoutTerminal: 'needs a terminal',
            }),
        ).resolves.toEqual(['b']);
    });

    test('throws a PROMPT_CANCELLED error when the prompt is cancelled', async () => {
        process.stdin.isTTY = true;
        clackMultiselect.mockResolvedValue(CANCEL_SYMBOL);

        await expect(
            multiselect({
                message: 'Skills',
                options,
                withoutTerminal: 'needs a terminal',
            }),
        ).rejects.toMatchObject({ name: PROMPT_CANCELLED });
    });

    test('throws a PROMPT_NEEDS_TERMINAL error without a terminal', async () => {
        process.stdin.isTTY = false;

        await expect(
            multiselect({
                message: 'Skills',
                options,
                withoutTerminal: 'needs a terminal',
            }),
        ).rejects.toMatchObject({
            name: PROMPT_NEEDS_TERMINAL,
            message: 'needs a terminal',
        });
        expect(clackMultiselect).not.toHaveBeenCalled();
    });
});
