import { log } from '@clack/prompts';
import config from '../../../config';
import {
    packageJsonProblemReasons,
    readPackageJson,
} from '../../../package-json';
import type { FrameworkOption } from '../../../types';
import { ejectTemplates, generateTemplates } from '../templates';
import type { FrameworkCoreModule } from '../types';
import { generateTemplateData, readStorybookMajor } from '../utils';

const storybook8Packages = {
    vue: '@storybook/vue3',
    react: '@storybook/react',
} satisfies Record<FrameworkOption, string>;

export const frameworkCoreModuleRun: FrameworkCoreModule['run'] = async ({
    componentName,
    path,
    componentFileName,
    storiesFileName,
    testsFileName,
    componentTemplate,
    storiesTemplate,
    testsTemplate,
}) => {
    const holaConfig = await config();

    const packageJson = readPackageJson();

    const storybookMajor =
        'manifest' in packageJson
            ? readStorybookMajor(packageJson.manifest)
            : undefined;

    if (
        storybookMajor === undefined &&
        (holaConfig.features?.storybook || holaConfig.features?.tests)
    ) {
        log.warn(
            `Couldn't read Storybook's major version from package.json${'problem' in packageJson ? ` (${packageJsonProblemReasons[packageJson.problem]})` : ''}, so Hola used the Storybook 8 imports from ${storybook8Packages[holaConfig.framework]}`,
        );
    }

    const templateData = generateTemplateData({
        componentName,
        componentPath: path,
        storybookMajor,
    });

    const templates = generateTemplates({
        componentFileName,
        storiesFileName,
        testsFileName,
        componentName,
        outputPath: path,
        templateData,
        componentTemplate,
        storiesTemplate,
        testsTemplate,
    });

    await templates.component();

    if (holaConfig.features?.storybook) {
        await templates.stories();
    }

    if (holaConfig.features?.tests) {
        await templates.tests();
    }
};

export const frameworkCoreModuleEject: FrameworkCoreModule['eject'] = async ({
    componentFileName,
    storiesFileName,
    testsFileName,
}) => {
    const holaConfig = await config();

    const templates = await ejectTemplates({
        componentFileName,
        storiesFileName,
        testsFileName,
    });

    await templates.component();

    if (holaConfig.features?.storybook) {
        await templates.stories();
    }

    if (holaConfig.features?.tests) {
        await templates.tests();
    }

    return templates.templatesPath;
};
