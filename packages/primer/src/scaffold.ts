import { lstatSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
    PrimerContextError,
    parsePrimerContext,
    resolveContext,
} from './context';
import { detectContext } from './detect';
import { renderTemplate } from './render';
import { compareSkill, installSkill, type SkillPlan } from './skills';
import {
    bundledTemplatesDir,
    listSkillsIn,
    loadTemplates,
    skillsDirIn,
} from './templates';
import {
    RuleSet,
    SkipReason,
    type DetectedContext,
    type OverwriteTarget,
    type PrimeOptions,
    type PrimeResult,
    type PrimerContext,
    type SkipReasonType,
} from './types';

const toInline = (items: string[], fallback: string): string =>
    items.length > 0 ? items.map((item) => `\`${item}\``).join(', ') : fallback;

const dependencyFilePhrases = {
    'package.json': 'in any `package.json`',
    'go.mod': 'in `go.mod`',
} satisfies Record<string, string>;

const isDependencyFile = (
    file: string,
): file is keyof typeof dependencyFilePhrases => file in dependencyFilePhrases;

export const templateVariables = (
    context: PrimerContext,
    detected: Pick<DetectedContext, 'dependencyFiles' | 'holaCommand'>,
): Record<string, string | string[] | boolean> => {
    const dependencyPhrases = detected.dependencyFiles
        .filter(isDependencyFile)
        .map((file) => dependencyFilePhrases[file]);

    return {
        ...Object.fromEntries(
            Object.values(RuleSet).map((ruleSet) => [
                ruleSet,
                context.ruleSets.includes(ruleSet),
            ]),
        ),
        name: context.name,
        description: context.description,
        purpose: context.purpose ?? '',
        writingStyle: context.writingStyle ?? '',
        codebase:
            context.purpose !== undefined ||
            context.layout.length > 0 ||
            context.commands.length > 0,
        techStack: context.techStack.join(', '),
        layout: context.layout,
        commands: context.commands,
        projectEssentials: context.projectEssentials,
        extraStopRules: context.extraStopRules,
        commits: context.commits,
        extraDoneChecks: context.extraDoneChecks,
        holaCommand: detected.holaCommand,
        dependencyFiles:
            dependencyPhrases.length > 0
                ? ` ${dependencyPhrases.join(' or ')}`
                : '',
        toolingConfig:
            context.toolingConfig.length > 0
                ? `: ${toInline(context.toolingConfig, '')}`
                : '',
        baselineCommands: toInline(
            context.baselineCommands,
            "the project's build, type check, lint and test commands, whichever exist",
        ),
        dodCommands: context.dodCommands.map(
            (command) => `\`${command}\` exits 0.`,
        ),
    };
};

type Existing = 'absent' | 'file' | 'other';

const existingAt = (path: string): Existing => {
    try {
        return lstatSync(path).isFile() ? 'file' : 'other';
    } catch (error) {
        if (
            error instanceof Error &&
            'code' in error &&
            error.code === 'ENOENT'
        ) {
            return 'absent';
        }

        throw error;
    }
};

const decideSkill = async (
    plan: SkillPlan,
    name: string,
    mayOverwrite: (target: OverwriteTarget) => Promise<boolean>,
): Promise<'install' | 'unchanged' | SkipReasonType> => {
    if (plan.kind === 'skip') {
        return plan.reason;
    }

    if (plan.kind === 'replace') {
        return (await mayOverwrite({ kind: 'skill', name }))
            ? 'install'
            : SkipReason.exists;
    }

    return plan.kind === 'unchanged' ? 'unchanged' : 'install';
};

export const primeFrom = async (
    templatesDir: string,
    options: PrimeOptions = {},
): Promise<PrimeResult> => {
    const cwd = resolve(options.cwd ?? process.cwd());
    const given = parsePrimerContext(
        Object.fromEntries(
            Object.entries(options.context ?? {}).filter(
                ([, value]) => value !== undefined,
            ),
        ),
    );
    const detected = detectContext(cwd);
    const context = resolveContext(detected, given);
    const availableSkills = listSkillsIn(templatesDir);

    const unknownSkills = context.skills.filter(
        (skill) => !availableSkills.includes(skill),
    );

    if (unknownSkills.length > 0) {
        throw new PrimerContextError(
            unknownSkills.map((skill) => `Unknown skill "${skill}"`),
        );
    }

    const variables = templateVariables(context, detected);

    const outputs = loadTemplates(templatesDir).map(({ fileName, source }) => ({
        fileName,
        contents: renderTemplate(source, variables, `${fileName}.tmpl`),
    }));

    const skillPlans = context.skills.map((name) => {
        const sourceDir = join(skillsDirIn(templatesDir), name);

        return { name, sourceDir, plan: compareSkill(sourceDir, cwd, name) };
    });

    const result: PrimeResult = {
        files: { written: [], skipped: [] },
        skills: { installed: [], unchanged: [], skipped: [] },
    };

    const mayOverwrite = async (target: OverwriteTarget): Promise<boolean> =>
        options.force === true ||
        (options.shouldOverwrite
            ? await options.shouldOverwrite(target)
            : false);

    const fileWrites: { fileName: string; contents: string }[] = [];

    for (const { fileName, contents } of outputs) {
        const existing = existingAt(join(cwd, fileName));

        if (existing === 'other') {
            result.files.skipped.push({
                name: fileName,
                reason: SkipReason.notRegular,
            });
        } else if (
            existing === 'absent' ||
            (await mayOverwrite({ kind: 'file', name: fileName }))
        ) {
            fileWrites.push({ fileName, contents });
        } else {
            result.files.skipped.push({
                name: fileName,
                reason: SkipReason.exists,
            });
        }
    }

    const skillInstalls: { name: string; sourceDir: string }[] = [];

    for (const { name, sourceDir, plan } of skillPlans) {
        const decision = await decideSkill(plan, name, mayOverwrite);

        if (decision === 'install') {
            skillInstalls.push({ name, sourceDir });
        } else if (decision === 'unchanged') {
            result.skills.unchanged.push(name);
        } else {
            result.skills.skipped.push({ name, reason: decision });
        }
    }

    for (const { fileName, contents } of fileWrites) {
        writeFileSync(join(cwd, fileName), contents, 'utf-8');
        result.files.written.push(fileName);
    }

    for (const { name, sourceDir } of skillInstalls) {
        installSkill(sourceDir, cwd, name);
        result.skills.installed.push(name);
    }

    return result;
};

export const prime = (options: PrimeOptions = {}): Promise<PrimeResult> =>
    primeFrom(bundledTemplatesDir(), options);
