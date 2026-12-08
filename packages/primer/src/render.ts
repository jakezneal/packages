type Variables = Record<string, string | string[] | boolean>;

const placeholderPattern = /\{\{(\w+)\}\}/g;
const aloneOnLine = /^\s*\{\{(\w+)\}\}\s*$/;
const blockOpen = /^\s*\{\{#if (!?)(\w+)\}\}\s*$/;
const blockClose = /^\s*\{\{\/if\}\}\s*$/;

const isTruthy = (value: string | string[] | boolean): boolean =>
    typeof value === 'boolean' ? value : value.length > 0;

const listPrefix = (
    previous: string | undefined,
): ((index: number) => string) => {
    const numbered = previous?.match(/^(\s*)(\d+)\.\s/);

    if (numbered) {
        const [, indent = '', start = '0'] = numbered;

        return (index) => `${indent}${Number(start) + index + 1}. `;
    }

    const bulleted = previous?.match(/^(\s*)[-*]\s/);

    return () => `${bulleted?.[1] ?? ''}- `;
};

export const renderTemplate = (
    source: string,
    variables: Variables,
    fileName: string,
): string => {
    const output: string[] = [];
    const conditions: boolean[] = [];

    for (const line of source.split('\n')) {
        const open = line.match(blockOpen);

        if (open) {
            const [, negation, name = ''] = open;
            const value = variables[name];

            if (value === undefined) {
                throw new Error(
                    `${fileName}: unknown condition {{#if ${name}}}`,
                );
            }

            conditions.push(
                negation === '!' ? !isTruthy(value) : isTruthy(value),
            );

            continue;
        }

        if (blockClose.test(line)) {
            if (conditions.pop() === undefined) {
                throw new Error(
                    `${fileName}: {{/if}} without a matching {{#if}}`,
                );
            }

            continue;
        }

        const stray = line.replace(placeholderPattern, '').indexOf('{{');

        if (stray !== -1) {
            throw new Error(
                `${fileName}: malformed marker near "${line.trim()}"`,
            );
        }

        const shown = conditions.every(Boolean);
        const key = line.match(aloneOnLine)?.[1];
        const value = key === undefined ? undefined : variables[key];

        if (Array.isArray(value)) {
            if (!shown) {
                continue;
            }

            const prefix = listPrefix(
                output.filter((existing) => existing.trim() !== '').at(-1),
            );

            output.push(...value.map((item, index) => prefix(index) + item));

            continue;
        }

        const rendered = line.replace(
            placeholderPattern,
            (_match, name: string) => {
                const replacement = variables[name];

                if (replacement === undefined) {
                    throw new Error(
                        `${fileName}: unknown placeholder {{${name}}}`,
                    );
                }

                if (typeof replacement === 'boolean') {
                    throw new Error(
                        `${fileName}: the condition {{${name}}} can't be used as a placeholder`,
                    );
                }

                if (Array.isArray(replacement)) {
                    throw new Error(
                        `${fileName}: the list placeholder {{${name}}} must be alone on its line`,
                    );
                }

                return replacement;
            },
        );

        if (shown) {
            output.push(rendered);
        }
    }

    if (conditions.length > 0) {
        throw new Error(`${fileName}: unclosed {{#if}} block`);
    }

    return `${output.join('\n').replace(/\n+$/, '')}\n`;
};
