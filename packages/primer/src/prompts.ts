import { note } from '@clack/prompts';
import { confirm, multiselect, text, type Option } from '@jakezneal/cli-kit';
import type { MergedContext } from './context';
import type { PrimerContext } from './types';

const withoutTerminal =
    "Can't ask the questions without a terminal. Pass --yes to use the detected and passed values";

const required = (value: string | undefined): string | undefined =>
    value?.trim() ? undefined : 'Required';

const askRequired = async (
    message: string,
    initialValue: string,
): Promise<string> => {
    const answer = await text({
        message,
        initialValue,
        withoutTerminal,
        validate: required,
    });

    return (answer ?? initialValue).trim();
};

const keepOrAdd = async (
    title: string,
    singular: string,
    initial: string[],
): Promise<string[]> => {
    let items = [...initial];

    if (items.length > 0) {
        note(items.map((item) => `- ${item}`).join('\n'), title);

        const keep = await confirm({
            message: 'Keep these?',
            initialValue: true,
            withoutTerminal,
        });

        if (!keep) {
            items = [];
        }
    }

    for (;;) {
        const added = (
            await text({
                message: `Add ${singular} (leave empty to finish)`,
                withoutTerminal,
            })
        )?.trim();

        if (!added) {
            return items;
        }

        items.push(added);
    }
};

export const promptForContext = async ({
    initial,
    availableSkills,
    suggestedSkills,
    skillsChosen,
}: {
    initial: MergedContext;
    availableSkills: string[];
    suggestedSkills: string[];
    skillsChosen: boolean;
}): Promise<PrimerContext> => {
    const name = await askRequired('Project name', initial.name);
    const description = await askRequired(
        'What is it? (for example "a Vue component library")',
        initial.description ?? '',
    );

    const techStack = (
        await askRequired(
            'Tech stack (comma-separated)',
            initial.techStack.join(', '),
        )
    )
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item !== '');

    const projectEssentials = await keepOrAdd(
        'Project essentials',
        'a project essential',
        initial.projectEssentials,
    );

    const extraStopRules = await keepOrAdd(
        'Extra stop rules',
        'a stop rule',
        initial.extraStopRules,
    );

    const dodCommands = await keepOrAdd(
        'Definition of Done commands',
        'a Definition of Done command',
        initial.dodCommands,
    );

    const skills =
        availableSkills.length > 0 && !skillsChosen
            ? await multiselect<Option<string>[], string>({
                  message: 'Skills to install in .claude/skills',
                  options: availableSkills.map((skill) => ({
                      value: skill,
                      label: skill,
                  })),
                  initialValues: suggestedSkills,
                  required: false,
                  withoutTerminal,
              })
            : initial.skills;

    return {
        name,
        description,
        ...(initial.purpose !== undefined && { purpose: initial.purpose }),
        ...(initial.writingStyle !== undefined && {
            writingStyle: initial.writingStyle,
        }),
        techStack,
        ruleSets: initial.ruleSets,
        layout: initial.layout,
        commands: initial.commands,
        projectEssentials,
        extraStopRules,
        toolingConfig: initial.toolingConfig,
        baselineCommands: initial.baselineCommands,
        dodCommands,
        extraDoneChecks: initial.extraDoneChecks,
        commits: initial.commits,
        skills,
    };
};
