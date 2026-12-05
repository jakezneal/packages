import { type DOMWrapper, type VueWrapper } from '@vue/test-utils';
import { type Component, type FunctionalComponent } from 'vue';

// Functional components come back from findAllComponents as DOMWrappers, not VueWrappers.
type TestIdComponent = Exclude<Component, FunctionalComponent>;

export interface TestIdHelpers {
    findByTestId: <T extends Node>(testId: string) => DOMWrapper<T>;
    findAllByTestId: <T extends Element>(testId: string) => DOMWrapper<T>[];
    findComponentByTestId: (
        component: TestIdComponent,
        testId: string,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- part of the published signature; a narrower type could break callers
    ) => VueWrapper<any, any> | undefined;
    findAllComponentsByTestId: (
        component: TestIdComponent,
        testId: string,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- part of the published signature; a narrower type could break callers
    ) => VueWrapper<any, any>[];
}

export const addTestIdHelpers = (wrapper: VueWrapper): TestIdHelpers => {
    const selector = (id: string) => `[data-testid="${id}"]`;

    const findByTestId = <T extends Node>(id: string) => {
        return wrapper.find<T>(selector(id));
    };

    const findAllByTestId = <T extends Element>(id: string) => {
        return wrapper.findAll<T>(selector(id));
    };

    const hasTestId = (component: VueWrapper, id: string): boolean => {
        // The attribute only reaches the root element when the component inherits attrs onto a single root.
        const instance = component.getCurrentComponent();
        const passed: unknown = instance.vnode.props?.['data-testid'];
        const root: unknown = instance.subTree.el;

        return (
            passed === id ||
            (root instanceof Element && root.getAttribute('data-testid') === id)
        );
    };

    const findComponentByTestId = (component: TestIdComponent, id: string) => {
        return wrapper
            .findAllComponents(component)
            ?.find((w) => hasTestId(w, id));
    };

    const findAllComponentsByTestId = (
        component: TestIdComponent,
        id: string,
    ) => {
        return wrapper
            .findAllComponents(component)
            ?.filter((w) => hasTestId(w, id));
    };

    return {
        findByTestId,
        findAllByTestId,
        findComponentByTestId,
        findAllComponentsByTestId,
    };
};
