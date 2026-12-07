import {
    confirm as _confirm,
    intro as _intro,
    multiselect as _multiselect,
    select as _select,
    text as _text,
    isCancel,
    log,
    outro,
    type CANCEL_SYMBOL,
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

const ensureTerminal = (withoutTerminal: string) => {
    if (!process.stdin.isTTY) {
        const error = new Error(withoutTerminal);
        error.name = PROMPT_NEEDS_TERMINAL;

        throw error;
    }
};

const bailIfCancelled = <Value>(
    promptResponse: typeof CANCEL_SYMBOL | Value,
): Value => {
    if (isCancel(promptResponse)) {
        const error = new Error();
        error.name = PROMPT_CANCELLED;

        throw error;
    }

    return promptResponse;
};

export const select = async <Options extends Option<Value>[], Value>({
    withoutTerminal,
    ...options
}: SelectOptions<Options, Value> & WithoutTerminal): Promise<Value> => {
    ensureTerminal(withoutTerminal);

    return bailIfCancelled(await _select(options));
};

interface MultiselectOptions<Options extends Option<Value>[], Value> {
    message: string;
    options: Options;
    initialValues?: Value[];
    required?: boolean;
}

export const multiselect = async <Options extends Option<Value>[], Value>({
    withoutTerminal,
    ...options
}: MultiselectOptions<Options, Value> & WithoutTerminal): Promise<Value[]> => {
    ensureTerminal(withoutTerminal);

    return bailIfCancelled(await _multiselect(options));
};

export const confirm = async ({
    withoutTerminal,
    ...options
}: ConfirmOptions & WithoutTerminal): Promise<boolean> => {
    ensureTerminal(withoutTerminal);

    return bailIfCancelled(await _confirm(options));
};

export const text = async ({
    withoutTerminal,
    ...options
}: TextOptions & WithoutTerminal): Promise<string | undefined> => {
    ensureTerminal(withoutTerminal);

    const answer = bailIfCancelled(await _text(options));

    // clack 1 resolves an empty string when nothing was typed; keep empty optional answers out of the config
    return answer === '' ? undefined : answer;
};

const intro = (value: string) => _intro(`✨ ${value}`);

export const promptScope = async (
    run: (payload: {
        intro: typeof intro;
        outro: typeof outro;
    }) => Promise<void>,
): Promise<boolean> => {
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
            // eslint-disable-next-line no-console -- clack has no logger for an unexpected error object, and the stack is needed
            console.error(e);
        }

        return false;
    }
};
