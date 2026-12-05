import { mount } from '@vue/test-utils';
import { describe, expect, test } from 'vitest';
import { type ComponentOptions, defineComponent, h } from 'vue';
import { addTestIdHelpers } from '../src/wrapper-plugins/test-id-helpers';

const Item = {
    setup:
        (_props, { slots }) =>
        () =>
            h('li', slots.default?.()),
} satisfies ComponentOptions;

const List = defineComponent({
    render() {
        return h('ul', [
            h(Item, { 'data-testid': 'item' }, () => 'first'),
            h(Item, { 'data-testid': 'other' }, () => 'other'),
            h(Item, { 'data-testid': 'item' }, () => 'second'),
        ]);
    },
});

const mountList = () => addTestIdHelpers(mount(List));

const TextInput = {
    inheritAttrs: false,
    setup:
        (_props, { slots, attrs }) =>
        () =>
            h('label', [slots.default?.(), h('input', attrs)]),
} satisfies ComponentOptions;

const Pair = {
    setup:
        (_props, { slots, attrs }) =>
        () => [h('dt', slots.default?.()), h('dd', attrs)],
} satisfies ComponentOptions;

const Wrapped = {
    setup: () => () =>
        h('dl', { 'data-testid': 'details' }, [
            h(Pair, { 'data-testid': 'pair' }, () => 'first'),
            h(Pair, { 'data-testid': 'other' }, () => 'other'),
        ]),
} satisfies ComponentOptions;

const Outer = {
    setup: () => () => h(Item, { 'data-testid': 'inner' }, () => 'inner'),
} satisfies ComponentOptions;

const SelfId = {
    setup: () => () => h('p', { 'data-testid': 'self' }, 'self'),
} satisfies ComponentOptions;

const Form = defineComponent({
    render() {
        return h('div', [
            h(TextInput, { 'data-testid': 'field' }, () => 'first'),
            h(TextInput, { 'data-testid': 'other' }, () => 'other'),
            h(TextInput, { 'data-testid': 'field' }, () => 'second'),
            h(Pair, { 'data-testid': 'pair' }, () => 'first'),
            h(Pair, { 'data-testid': 'other' }, () => 'other'),
            h(Pair, { 'data-testid': 'pair' }, () => 'second'),
            h(SelfId),
        ]);
    },
});

const mountForm = () => addTestIdHelpers(mount(Form));

describe('addTestIdHelpers', () => {
    test('findByTestId finds an element by its data-testid', () => {
        expect(mountList().findByTestId('other').text()).toBe('other');
    });

    test('findAllByTestId finds every element with the data-testid, in document order', () => {
        expect(
            mountList()
                .findAllByTestId('item')
                .map((w) => w.text()),
        ).toEqual(['first', 'second']);
    });

    test('findComponentByTestId returns the first matching component', () => {
        expect(mountList().findComponentByTestId(Item, 'item')?.text()).toBe(
            'first',
        );
    });

    test('findComponentByTestId returns undefined when nothing matches', () => {
        expect(
            mountList().findComponentByTestId(Item, 'missing'),
        ).toBeUndefined();
    });

    test('findAllComponentsByTestId returns every matching component, in document order', () => {
        expect(
            mountList()
                .findAllComponentsByTestId(Item, 'item')
                .map((w) => w.text()),
        ).toEqual(['first', 'second']);
    });

    test('findAllComponentsByTestId returns an empty array when nothing matches', () => {
        expect(mountList().findAllComponentsByTestId(Item, 'missing')).toEqual(
            [],
        );
    });

    describe.each([
        { name: 'inheritAttrs: false', component: TextInput, id: 'field' },
        { name: 'several root nodes', component: Pair, id: 'pair' },
    ])('a component with $name', ({ component, id }) => {
        test('findComponentByTestId returns the first matching component', () => {
            expect(
                mountForm().findComponentByTestId(component, id)?.text(),
            ).toBe('first');
        });

        test('findComponentByTestId returns undefined when nothing matches', () => {
            expect(
                mountForm().findComponentByTestId(component, 'missing'),
            ).toBeUndefined();
        });

        test('findAllComponentsByTestId returns every matching component, in document order', () => {
            expect(
                mountForm()
                    .findAllComponentsByTestId(component, id)
                    .map((w) => w.text()),
            ).toEqual(['first', 'second']);
        });

        test('findAllComponentsByTestId returns an empty array when nothing matches', () => {
            expect(
                mountForm().findAllComponentsByTestId(component, 'missing'),
            ).toEqual([]);
        });
    });

    describe('a component that sets data-testid on its own root element', () => {
        test('findComponentByTestId finds it', () => {
            expect(
                mountForm().findComponentByTestId(SelfId, 'self')?.text(),
            ).toBe('self');
        });

        test('findAllComponentsByTestId finds it alone', () => {
            expect(
                mountForm().findAllComponentsByTestId(SelfId, 'self'),
            ).toHaveLength(1);
        });
    });

    describe('a component with several root nodes inside an element that has a data-testid', () => {
        test('findComponentByTestId does not match the id of the element around it', () => {
            expect(
                addTestIdHelpers(mount(Wrapped)).findComponentByTestId(
                    Pair,
                    'details',
                ),
            ).toBeUndefined();
        });

        test('findAllComponentsByTestId does not match the id of the element around it', () => {
            expect(
                addTestIdHelpers(mount(Wrapped)).findAllComponentsByTestId(
                    Pair,
                    'details',
                ),
            ).toEqual([]);
        });
    });

    test('a component whose root is another component matches the id on that root element', () => {
        expect(
            addTestIdHelpers(
                mount(defineComponent({ render: () => h('ul', [h(Outer)]) })),
            )
                .findComponentByTestId(Outer, 'inner')
                ?.text(),
        ).toBe('inner');
    });
});

const Option = defineComponent({
    props: { label: { type: String, required: true } },
    setup: (props) => () => h('li', props.label),
});

const Tag = defineComponent(
    (props: { label: string }) => () => h('span', props.label),
    { props: ['label'] },
);

const Menu = defineComponent({
    render: () =>
        h('div', [
            h('ul', [
                h(Option, { label: 'first', 'data-testid': 'option' }),
                h(Option, { label: 'other', 'data-testid': 'other' }),
                h(Option, { label: 'second', 'data-testid': 'option' }),
            ]),
            h(Tag, { label: 'first', 'data-testid': 'tag' }),
            h(Tag, { label: 'second', 'data-testid': 'tag' }),
        ]),
});

describe.each([
    { name: 'defineComponent with props', component: Option, id: 'option' },
    {
        name: 'defineComponent with a setup function',
        component: Tag,
        id: 'tag',
    },
])('a $name child', ({ component, id }) => {
    test('findComponentByTestId returns the first matching component', () => {
        expect(
            addTestIdHelpers(mount(Menu))
                .findComponentByTestId(component, id)
                ?.text(),
        ).toBe('first');
    });

    test('findAllComponentsByTestId returns every matching component, in document order', () => {
        expect(
            addTestIdHelpers(mount(Menu))
                .findAllComponentsByTestId(component, id)
                .map((w) => w.text()),
        ).toEqual(['first', 'second']);
    });

    test('nothing matches', () => {
        const helpers = addTestIdHelpers(mount(Menu));

        expect(
            helpers.findComponentByTestId(component, 'missing'),
        ).toBeUndefined();
        expect(helpers.findAllComponentsByTestId(component, 'missing')).toEqual(
            [],
        );
    });
});
