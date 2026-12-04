import type { TemplateData } from '../../../types';

export default (value: TemplateData): string => `<template>
    <div class="${value.component.name.kebab}">
        ${value.component.name.pascal}
    </div>
</template>

<script setup lang="ts">
    export interface ${value.component.name.pascal}Props {}

    defineProps<${value.component.name.pascal}Props>();
</script>
`;
