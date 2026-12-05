import { relative, resolve } from 'pathe';
import { camelCase, kebabCase, pascalCase } from 'scule';
import { isRecord } from '../../package-json';
import type { TemplateData } from './types';

export const parseStorybookMajor = (range: string): number | undefined => {
    const match = range
        .trim()
        .match(/^(?:workspace:|npm:storybook@)?[\s=v^~>]*(\d+)(?=$|[.\sx*|-])/);

    return match ? Number(match[1]) : undefined;
};

export const readStorybookMajor = (
    packageJson: Record<string, unknown>,
): number | undefined => {
    for (const field of ['devDependencies', 'dependencies']) {
        const dependencies = packageJson[field];

        if (isRecord(dependencies)) {
            const range = dependencies.storybook;

            if (typeof range === 'string') {
                return parseStorybookMajor(range);
            }
        }
    }

    return undefined;
};

export const generateTemplateData = ({
    componentName,
    componentPath,
    storybookMajor,
}: {
    componentName: string;
    componentPath: string;
    storybookMajor: number | undefined;
}): TemplateData => {
    return {
        component: {
            name: {
                pascal: pascalCase(componentName),
                kebab: kebabCase(componentName),
                camel: camelCase(componentName),
            },
        },

        paths: {
            fromRoot: (path) => {
                const root = process.cwd();
                const fullComponentPath = resolve(root, componentPath);
                const fullPath = resolve(root, path);

                return relative(fullComponentPath, fullPath);
            },
        },

        storybookV9: storybookMajor !== undefined && storybookMajor >= 9,
    };
};
