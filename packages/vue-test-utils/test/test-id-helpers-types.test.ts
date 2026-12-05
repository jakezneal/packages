import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expectTypeOf, test } from 'vitest';
import {
    defineComponent,
    h,
    type ComponentOptions,
    type DefineComponent,
    type FunctionalComponent,
} from 'vue';
import {
    addTestIdHelpers,
    type TestIdHelpers,
} from '../src/wrapper-plugins/test-id-helpers';

const Options = { setup: () => () => h('p') } satisfies ComponentOptions;
const Defined = defineComponent({ render: () => h('p') });
const WithProps = defineComponent({
    props: { label: { type: String, required: true } },
    emits: ['select'],
    setup: (props) => () => h('p', props.label),
});
const SetupFunction = defineComponent(
    (props: { label: string }) => () => h('p', props.label),
    { props: ['label'] },
);
const OptionsApi = defineComponent({
    data: () => ({ count: 1 }),
    computed: {
        double(): number {
            return this.count * 2;
        },
    },
    render() {
        return h('p', this.double);
    },
});
type Sfc = DefineComponent<{ label: string }>;
type ShimmedSfc = DefineComponent<object, object, unknown>;
const Functional: FunctionalComponent = () => h('p');

const helpers = addTestIdHelpers(mount(Defined));

describe('test-id helper types', () => {
    test('addTestIdHelpers returns TestIdHelpers', () => {
        expectTypeOf(addTestIdHelpers).returns.toEqualTypeOf<TestIdHelpers>();
    });

    test('VueWrapper has the helpers from TestIdHelpers', () => {
        expectTypeOf<
            Pick<VueWrapper, keyof TestIdHelpers>
        >().toEqualTypeOf<TestIdHelpers>();
    });

    test('findComponentByTestId accepts plain options and defineComponent results', () => {
        expectTypeOf(helpers.findComponentByTestId).toBeCallableWith(
            Options,
            'id',
        );
        expectTypeOf(helpers.findComponentByTestId).toBeCallableWith(
            { name: 'my-component' },
            'id',
        );
        expectTypeOf(helpers.findComponentByTestId).toBeCallableWith(
            Defined,
            'id',
        );
        expectTypeOf(helpers.findComponentByTestId).toBeCallableWith(
            WithProps,
            'id',
        );
        expectTypeOf(helpers.findComponentByTestId).toBeCallableWith(
            SetupFunction,
            'id',
        );
        expectTypeOf(helpers.findComponentByTestId).toBeCallableWith(
            OptionsApi,
            'id',
        );
        expectTypeOf<Sfc>().toExtend<
            Parameters<TestIdHelpers['findComponentByTestId']>[0]
        >();
        expectTypeOf<ShimmedSfc>().toExtend<
            Parameters<TestIdHelpers['findComponentByTestId']>[0]
        >();
    });

    test('findAllComponentsByTestId accepts plain options and defineComponent results', () => {
        expectTypeOf(helpers.findAllComponentsByTestId).toBeCallableWith(
            Options,
            'id',
        );
        expectTypeOf(helpers.findAllComponentsByTestId).toBeCallableWith(
            { name: 'my-component' },
            'id',
        );
        expectTypeOf(helpers.findAllComponentsByTestId).toBeCallableWith(
            Defined,
            'id',
        );
        expectTypeOf(helpers.findAllComponentsByTestId).toBeCallableWith(
            WithProps,
            'id',
        );
        expectTypeOf(helpers.findAllComponentsByTestId).toBeCallableWith(
            SetupFunction,
            'id',
        );
        expectTypeOf(helpers.findAllComponentsByTestId).toBeCallableWith(
            OptionsApi,
            'id',
        );
        expectTypeOf<Sfc>().toExtend<
            Parameters<TestIdHelpers['findAllComponentsByTestId']>[0]
        >();
        expectTypeOf<ShimmedSfc>().toExtend<
            Parameters<TestIdHelpers['findAllComponentsByTestId']>[0]
        >();
    });

    test('both component helpers take the same component type', () => {
        expectTypeOf<
            Parameters<TestIdHelpers['findComponentByTestId']>[0]
        >().toEqualTypeOf<
            Parameters<TestIdHelpers['findAllComponentsByTestId']>[0]
        >();
    });

    test('the component helpers reject functional components', () => {
        // @ts-expect-error -- functional components come back as DOMWrappers, so the helpers cannot return a VueWrapper for them
        helpers.findComponentByTestId(Functional, 'id');
        // @ts-expect-error -- functional components come back as DOMWrappers, so the helpers cannot return a VueWrapper for them
        helpers.findAllComponentsByTestId(Functional, 'id');
    });
});
