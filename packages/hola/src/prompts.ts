import {
    confirm as _confirm,
    intro as _intro,
    select as _select,
    text as _text,
    isCancel,
    log,
    outro,
    type ConfirmOptions,
    type TextOptions,
} from '@clack/prompts';

type Primitive = Readonly<string | boolean | number>;

export type Option<Value> = Value extends Primitive
    ? { value: Value; label?: string; hint?: string }
    : { value: Value; label: string; hint?: string };

interface SelectOptions<Options extends Option<Value>[], Value> {
    message: string;
    options: Options;
    initialValue?: Value;
}

export const PROMPT_CANCELLED = 'PROMPT_CANCELLED';
export const PROMPT_NEEDS_TERMINAL = 'PROMPT_NEEDS_TERMINAL';

type WithoutTerminal = { withoutTerminal: string };

function ensureTerminal(withoutTerminal: string) {
    if (!process.stdin.isTTY) {
        const error = new Error(withoutTerminal);
        error.name = PROMPT_NEEDS_TERMINAL;

        throw error;
    }
}

function bailIfCancelled<Value>(promptResponse: symbol | Value) {
    if (isCancel(promptResponse)) {
        const error = new Error();
        error.name = PROMPT_CANCELLED;

        throw error;
    }

    return promptResponse;
}

export async function select<Options extends Option<Value>[], Value>({
    withoutTerminal,
    ...options
}: SelectOptions<Options, Value> & WithoutTerminal): Promise<Value> {
    ensureTerminal(withoutTerminal);

    return bailIfCancelled(await _select(options));
}

export async function confirm({
    withoutTerminal,
    ...options
}: ConfirmOptions & WithoutTerminal): Promise<boolean> {
    ensureTerminal(withoutTerminal);

    return bailIfCancelled(await _confirm(options));
}

// clack resolves undefined, not an empty string, when nothing was typed
export async function text({
    withoutTerminal,
    ...options
}: TextOptions & WithoutTerminal): Promise<string | undefined> {
    ensureTerminal(withoutTerminal);

    return bailIfCancelled(await _text(options));
}

function intro(value: string) {
    return _intro(`✨ ${value}`);
}

export async function promptScope(
    run: (payload: {
        intro: typeof intro;
        outro: typeof outro;
    }) => Promise<void>,
): Promise<boolean> {
    try {
        await run({
            intro,
            outro,
        });

        return true;
    } catch (e) {
        if (e instanceof Error && e.name === PROMPT_CANCELLED) {
            outro('Cancelled');

            return false;
        }

        process.exitCode = 1;

        if (e instanceof Error && e.name === PROMPT_NEEDS_TERMINAL) {
            log.error(e.message);
        } else {
            console.error(e);
        }

        return false;
    }
}
