import { config as globalConfig } from '@vue/test-utils';
import merge from 'lodash.merge';
import { type Directive } from 'vue';
import { type Stubs } from './types';
import './vue-test-utils';

export const setPlugins = (plugins = {}): void => {
    merge(globalConfig.global.plugins, plugins);
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- part of the published signature; a narrower type could break callers
export const setWrapperPlugins = (plugins: Record<string, any> = {}): void => {
    Object.entries(plugins).forEach(([, value]) => {
        globalConfig.plugins.VueWrapper.install(value);
    });
};

export const setStubs = (stubs = {}): void => {
    merge(globalConfig.global.stubs, stubs);
};

export const setMocks = (mocks = {}): void => {
    merge(globalConfig.global.mocks, mocks);
};

export const mockDirectives = (
    directives: Record<string, Directive> = {},
): void => {
    Object.entries(directives).forEach(([name, value]) => {
        globalConfig.global.directives[name] = value;
    });
};

export const mockComponents = (components: Stubs = {}): void => {
    Object.entries(components).forEach(([name, value]) => {
        globalConfig.global.stubs[name] = value;
    });
};
