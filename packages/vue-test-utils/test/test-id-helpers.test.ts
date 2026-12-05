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
});
