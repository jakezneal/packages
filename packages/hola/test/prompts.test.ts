import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const { clackText } = vi.hoisted(() => ({ clackText: vi.fn() }));

vi.mock('@clack/prompts', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@clack/prompts')>()),
    text: clackText,
}));

import { CANCEL_SYMBOL } from '@clack/prompts';

import { PROMPT_CANCELLED, text } from '../src/prompts';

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
