const absolutePathPattern = /^(?:[a-zA-Z]:|[\\/])/;

const pathSeparatorPattern = /[\\/]/;

export const ComponentPathError = {
    Absolute: 'absolute',
    Outside: 'outside',
} as const;

export type ComponentPathErrorType =
    (typeof ComponentPathError)[keyof typeof ComponentPathError];

export type ParsedComponentPath =
    | { name: string; folders: string[] }
    | { error: ComponentPathErrorType };

export const resolveFolders = (segments: string[]): string[] | undefined => {
    const folders: string[] = [];

    for (const segment of segments) {
        if (segment === '..') {
            while (folders.at(-1) === '.') {
                folders.pop();
            }

            if (folders.pop() === undefined) {
                return undefined;
            }
        } else if (segment) {
            folders.push(segment);
        }
    }

    return folders;
};

export const parseComponentPath = (
    providedComponentPath: string,
): ParsedComponentPath => {
    const segments = providedComponentPath.split(pathSeparatorPattern);
    const name = segments.pop() ?? '';

    if (
        [
            providedComponentPath,
            providedComponentPath.slice(
                providedComponentPath.lastIndexOf('/') + 1,
            ),
            name,
        ].some((value) => absolutePathPattern.test(value))
    ) {
        return { error: ComponentPathError.Absolute };
    }

    const folders = resolveFolders(segments);

    if (!folders || !resolveFolders([...folders, name])) {
        return { error: ComponentPathError.Outside };
    }

    if (absolutePathPattern.test(folders[0] ?? '')) {
        return { error: ComponentPathError.Absolute };
    }

    return { name, folders };
};
