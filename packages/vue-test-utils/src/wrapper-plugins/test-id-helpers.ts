import { type DOMWrapper, type VueWrapper } from '@vue/test-utils';
import { type ComponentOptions } from 'vue';

export const addTestIdHelpers = (
    wrapper: VueWrapper,
): {
    findByTestId: <T extends Node>(id: string) => DOMWrapper<T>;
    findAllByTestId: <T extends Element>(id: string) => DOMWrapper<T>[];
    findComponentByTestId: (
        component: ComponentOptions,
        id: string,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- part of the published signature; a narrower type could break callers
    ) => VueWrapper<any, any> | undefined;
    findAllComponentsByTestId: (
        component: ComponentOptions,
        id: string,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- part of the published signature; a narrower type could break callers
    ) => VueWrapper<any, any>[];
} => {
    const selector = (id: string) => `[data-testid="${id}"]`;

    const findByTestId = <T extends Node>(id: string) => {
        return wrapper.find<T>(selector(id));
    };

    const findAllByTestId = <T extends Element>(id: string) => {
        return wrapper.findAll<T>(selector(id));
    };

    const findComponentByTestId = (component: ComponentOptions, id: string) => {
        return wrapper
            .findAllComponents(component)
            ?.find((w) => w.attributes('data-testid') === id);
    };

    const findAllComponentsByTestId = (
        component: ComponentOptions,
        id: string,
    ) => {
        return wrapper
            .findAllComponents(component)
            ?.filter((w) => w.attributes('data-testid') === id);
    };

    return {
        findByTestId,
        findAllByTestId,
        findComponentByTestId,
        findAllComponentsByTestId,
    } satisfies Pick<
        VueWrapper,
        | 'findByTestId'
        | 'findAllByTestId'
        | 'findComponentByTestId'
        | 'findAllComponentsByTestId'
    >;
};
