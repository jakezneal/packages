import { type DOMWrapper } from '@vue/test-utils';
import type { ComponentOptions } from 'vue';

declare module '@vue/test-utils' {
    interface VueWrapper {
        findByTestId<T extends Node>(testId: string): DOMWrapper<T>;
        findAllByTestId<T extends Element>(testId: string): DOMWrapper<T>[];
        findComponentByTestId(
            component: ComponentOptions,
            testId: string,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any -- part of the published signature; a narrower type could break callers
        ): VueWrapper<any, any> | undefined;
        findAllComponentsByTestId(
            component: ComponentOptions,
            testId: string,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any -- part of the published signature; a narrower type could break callers
        ): VueWrapper<any, any>[];
    }
}
