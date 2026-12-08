import { isRecord } from '@jakezneal/cli-kit';
import {
    RuleSet,
    type DetectedContext,
    type PrimerContext,
    type RuleSetType,
} from './types';

const textKeys = ['name', 'description', 'purpose', 'writingStyle'] as const;

const listKeys = [
    'techStack',
    'layout',
    'commands',
    'projectEssentials',
    'extraStopRules',
    'toolingConfig',
    'baselineCommands',
    'dodCommands',
    'extraDoneChecks',
    'commits',
    'skills',
] as const;

const ruleSetIds = Object.values<string>(RuleSet);

export const isRuleSet = (value: string): value is RuleSetType =>
    ruleSetIds.includes(value);

export const skillNamePattern = /^[a-z0-9][a-z0-9-]{0,63}$/;

export class PrimerContextError extends Error {
    readonly problems: string[];

    constructor(problems: string[]) {
        super(problems.join('\n'));
        this.name = 'PrimerContextError';
        this.problems = problems;
    }
}

const isTextKey = (key: string): key is (typeof textKeys)[number] =>
    (textKeys as readonly string[]).includes(key);

const isListKey = (key: string): key is (typeof listKeys)[number] =>
    (listKeys as readonly string[]).includes(key);

type ParsedText = { text: string } | { problem: string };

const parseText = (label: string, value: unknown): ParsedText => {
    if (typeof value !== 'string') {
        return { problem: `${label} must be a string` };
    }

    if (value.trim() === '') {
        return { problem: `${label} must not be empty` };
    }

    return /[\r\n]/.test(value)
        ? { problem: `${label} must be a single line` }
        : { text: value.trim() };
};

export const parsePrimerContext = (value: unknown): Partial<PrimerContext> => {
    if (!isRecord(value) || Array.isArray(value)) {
        throw new PrimerContextError(['context must be a JSON object']);
    }

    const problems: string[] = [];
    const parsed: Partial<PrimerContext> = {};

    for (const [key, entry] of Object.entries(value)) {
        if (key === 'ruleSets') {
            if (!Array.isArray(entry)) {
                problems.push('"ruleSets" must be an array of strings');

                continue;
            }

            const items: RuleSetType[] = [];

            entry.forEach((item: unknown, index) => {
                const result = parseText(`"ruleSets" item ${index + 1}`, item);

                if ('problem' in result) {
                    problems.push(result.problem);
                } else if (!isRuleSet(result.text)) {
                    problems.push(
                        `"ruleSets" item ${index + 1} is not a known rule set (${ruleSetIds.join(', ')})`,
                    );
                } else {
                    items.push(result.text);
                }
            });

            parsed.ruleSets = items;
        } else if (isTextKey(key)) {
            const result = parseText(`"${key}"`, entry);

            if ('problem' in result) {
                problems.push(result.problem);
            } else {
                parsed[key] = result.text;
            }
        } else if (isListKey(key)) {
            if (!Array.isArray(entry)) {
                problems.push(`"${key}" must be an array of strings`);

                continue;
            }

            const items: string[] = [];

            entry.forEach((item: unknown, index) => {
                const result = parseText(`"${key}" item ${index + 1}`, item);

                if ('problem' in result) {
                    problems.push(result.problem);
                } else if (
                    key === 'skills' &&
                    !skillNamePattern.test(result.text)
                ) {
                    problems.push(
                        `"skills" item ${index + 1} is not a valid skill name (lowercase letters, digits and hyphens)`,
                    );
                } else {
                    items.push(result.text);
                }
            });

            parsed[key] = items;
        } else {
            problems.push(`Unknown key "${key}"`);
        }
    }

    if (problems.length > 0) {
        throw new PrimerContextError(problems);
    }

    return parsed;
};

export type MergedContext = Omit<PrimerContext, 'description'> &
    Partial<Pick<PrimerContext, 'description'>>;

export const mergeContext = (
    detected: DetectedContext,
    ...layers: Partial<PrimerContext>[]
): MergedContext => {
    const merged: MergedContext = {
        name: detected.name,
        techStack: detected.techStack,
        ruleSets: detected.ruleSets,
        layout: [],
        commands: [],
        projectEssentials: [],
        extraStopRules: [],
        toolingConfig: detected.toolingConfig,
        baselineCommands: detected.baselineCommands,
        dodCommands: detected.dodCommands,
        extraDoneChecks: [],
        commits: [],
        skills: [],
    };

    for (const layer of layers) {
        for (const [key, entry] of Object.entries(layer)) {
            if (entry !== undefined) {
                Object.assign(merged, { [key]: entry });
            }
        }
    }

    return merged;
};

export const resolveContext = (
    detected: DetectedContext,
    ...layers: Partial<PrimerContext>[]
): PrimerContext => {
    const { description, ...rest } = mergeContext(detected, ...layers);
    const problems: string[] = [];

    if (description === undefined) {
        problems.push(
            'description is required: pass --description or set "description" in the context',
        );
    }

    if (rest.techStack.length === 0) {
        problems.push(
            'techStack is empty: pass --stack or set "techStack" in the context',
        );
    }

    if (description === undefined || problems.length > 0) {
        throw new PrimerContextError(problems);
    }

    return { ...rest, description };
};
