import { type TestIdHelpers } from './wrapper-plugins/test-id-helpers';

declare module '@vue/test-utils' {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- declaration merging needs an interface; its members come from TestIdHelpers
    interface VueWrapper extends TestIdHelpers {}
}
