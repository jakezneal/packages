#!/usr/bin/env node

import { log } from '@clack/prompts';
import { confirm, promptScope, readPackageVersion } from '@jakezneal/cli-kit';
import { defineCommand, runMain } from 'citty';
import {
    PrimerContextError,
    mergeContext,
    parsePrimerContext,
} from './context';
import { detectContext } from './detect';
import { promptForContext } from './prompts';
import { prime } from './scaffold';
import { listSkills, suggestSkills } from './templates';
import {
    type PrimeResult,
    type PrimerContext,
    type SkipReasonType,
} from './types';

const skipReasons = {
    exists: 'it already exists (pass --force to replace it)',
    notRegular: "it isn't a regular file or folder",
    symlinkedParent: 'a parent folder is a symlink',
    containsSymlink: 'the skill contains a symlink',
} satisfies Record<SkipReasonType, string>;

const splitList = (value: string): string[] =>
    value
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item !== '');

const contextFromArgs = (
    args: {
        context?: string;
        description?: string;
        stack?: string;
        skills?: string;
    },
    cwd: string,
): Partial<PrimerContext> => {
    let fromJson: Partial<PrimerContext> = {};

    if (args.context) {
        let json: unknown;

        try {
            json = JSON.parse(args.context);
        } catch (error) {
            throw new PrimerContextError([
                `--context is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
            ]);
        }

        fromJson = parsePrimerContext(json);
    }

    const fromFlags = parsePrimerContext({
        ...(args.description && { description: args.description }),
        ...(args.stack && { techStack: splitList(args.stack) }),
    });

    const given = { ...fromJson, ...fromFlags };

    if (!args.skills) {
        return given;
    }

    if (args.skills === 'detected') {
        return {
            ...given,
            skills: suggestSkills(
                mergeContext(detectContext(cwd), given).ruleSets,
            ),
        };
    }

    return {
        ...given,
        ...parsePrimerContext({
            skills:
                args.skills === 'all' ? listSkills() : splitList(args.skills),
        }),
    };
};

const report = (result: PrimeResult, noSkillsMatched: boolean): void => {
    for (const name of result.files.written) {
        log.success(`Wrote ${name}`);
    }

    for (const { name, reason } of result.files.skipped) {
        log.warn(`Skipped ${name}: ${skipReasons[reason]}`);
    }

    for (const name of result.skills.installed) {
        log.success(`Installed skill ${name}`);
    }

    for (const name of result.skills.unchanged) {
        log.info(`Skill ${name} is up to date`);
    }

    for (const { name, reason } of result.skills.skipped) {
        log.warn(`Skipped skill ${name}: ${skipReasons[reason]}`);
    }

    if (noSkillsMatched) {
        log.info('No skills match this project');
    }
};

const fail = (error: unknown): void => {
    process.exitCode = 1;

    if (error instanceof PrimerContextError) {
        for (const problem of error.problems) {
            log.error(problem);
        }
    } else {
        log.error(error instanceof Error ? error.message : String(error));
    }
};

const main = defineCommand({
    meta: {
        name: 'primer',
        version: readPackageVersion(
            new URL('../package.json', import.meta.url),
        ),
        description:
            '🖌️ Prime a codebase with AI agent instructions and skills',
    },
    args: {
        yes: {
            type: 'boolean',
            alias: 'y',
            description:
                'Skip the questions and use the detected and passed values',
            default: false,
        },
        force: {
            type: 'boolean',
            alias: 'f',
            description: 'Replace existing files and skills without asking',
            default: false,
        },
        description: {
            type: 'string',
            description:
                'What the project is, for example "a Vue component library"',
        },
        stack: {
            type: 'string',
            description:
                'Comma-separated tech stack, for example "Next.js,TypeScript,Tailwind CSS"',
        },
        skills: {
            type: 'string',
            description:
                'Comma-separated skill names to install, "all", or "detected"',
        },
        context: {
            type: 'string',
            description:
                'JSON object of context values, for other tools to pass in',
        },
    },
    async run({ args }) {
        const cwd = process.cwd();

        let given: Partial<PrimerContext>;

        try {
            given = contextFromArgs(args, cwd);
        } catch (error) {
            fail(error);

            return;
        }

        const noSkillsMatched =
            args.skills === 'detected' && given.skills?.length === 0;

        if (args.yes) {
            try {
                report(
                    await prime({ cwd, context: given, force: args.force }),
                    noSkillsMatched,
                );
            } catch (error) {
                fail(error);
            }

            return;
        }

        await promptScope(async ({ intro, outro }) => {
            intro('🖌️ Primer');

            const initial = mergeContext(detectContext(cwd), given);

            const context = await promptForContext({
                initial,
                availableSkills: listSkills(),
                suggestedSkills: suggestSkills(initial.ruleSets),
                skillsChosen: given.skills !== undefined,
            });

            try {
                const result = await prime({
                    cwd,
                    context,
                    force: args.force,
                    shouldOverwrite: ({ kind, name }) =>
                        confirm({
                            message:
                                kind === 'file'
                                    ? `Overwrite ${name}?`
                                    : `Replace skill ${name}?`,
                            initialValue: false,
                            withoutTerminal: 'Needs a terminal',
                        }),
                });

                report(result, noSkillsMatched);
                outro('Primed');
            } catch (error) {
                if (!(error instanceof PrimerContextError)) {
                    throw error;
                }

                fail(error);
            }
        });
    },
});

runMain(main);
