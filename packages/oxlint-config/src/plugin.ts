import { definePlugin, defineRule } from '@oxlint/plugins';

export const noEnum = defineRule({
    meta: {
        type: 'problem',
        docs: {
            description: 'Disallow enums in favour of `as const` objects',
        },
        messages: {
            noEnum: 'Use an `as const` object with a derived `<Name>Type` union instead of an enum.',
        },
        schema: [],
    },
    create: (context) => ({
        TSEnumDeclaration: (node) => {
            context.report({ node, messageId: 'noEnum' });
        },
    }),
});

export default definePlugin({
    meta: { name: 'jakezneal' },
    rules: { 'no-enum': noEnum },
});
