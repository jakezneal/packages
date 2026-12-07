type Variables = Record<string, string | string[]>;

const placeholderPattern = /\{\{(\w+)\}\}/g;
const aloneOnLine = /^\s*\{\{(\w+)\}\}\s*$/;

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

    for (const line of source.split('\n')) {
        const key = line.match(aloneOnLine)?.[1];
        const value = key === undefined ? undefined : variables[key];

        if (Array.isArray(value)) {
            const prefix = listPrefix(
                output.filter((existing) => existing.trim() !== '').at(-1),
            );

            output.push(...value.map((item, index) => prefix(index) + item));

            continue;
        }

        output.push(
            line.replace(placeholderPattern, (_match, name: string) => {
                const replacement = variables[name];

                if (replacement === undefined) {
                    throw new Error(
                        `${fileName}: unknown placeholder {{${name}}}`,
                    );
                }

                if (Array.isArray(replacement)) {
                    throw new Error(
                        `${fileName}: the list placeholder {{${name}}} must be alone on its line`,
                    );
                }

                return replacement;
            }),
        );
    }

    return `${output.join('\n').replace(/\n+$/, '')}\n`;
};
