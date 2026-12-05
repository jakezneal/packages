import { describe, expect, test } from 'vitest';
import {
    ComponentPathError,
    parseComponentPath,
} from '../src/commands/make-component/component-path';

describe('parseComponentPath', () => {
    test.each([
        ['AppAlert', [], 'AppAlert'],
        ['ui/AppAlert', ['ui'], 'AppAlert'],
        ['ui/x/AppAlert', ['ui', 'x'], 'AppAlert'],
        ['ui\\x\\AppAlert', ['ui', 'x'], 'AppAlert'],
        ['ui/\\x/AppAlert', ['ui', 'x'], 'AppAlert'],
        ['ui/x\\..\\AppAlert', ['ui'], 'AppAlert'],
        ['ui/x/../AppAlert', ['ui'], 'AppAlert'],
        ['ui/x\\..\\..\\AppAlert', [], 'AppAlert'],
        ['./components/MyComponent', ['.', 'components'], 'MyComponent'],
        ['./ui/../x/AppAlert', ['.', 'x'], 'AppAlert'],
        ['ui//AppAlert', ['ui'], 'AppAlert'],
        ['ui/AppAlert/', ['ui', 'AppAlert'], ''],
    ])('accepts %j', (input, folders, name) => {
        expect(parseComponentPath(input)).toEqual({ folders, name });
    });

    test.each([
        '..',
        '../AppAlert',
        '..\\Shared\\AppAlert',
        './../AppAlert',
        'ui/../..',
        'ui/../../AppAlert',
        'ui/./../../AppAlert',
        'ui\\..\\..\\AppAlert',
        'a/b/../../../escaped/AppAlert',
        'ui/x/../../../escaped/AppAlert',
    ])('rejects %j as outside the project', (input) => {
        expect(parseComponentPath(input)).toEqual({
            error: ComponentPathError.Outside,
        });
    });

    test.each([
        '/AppAlert',
        '/abs/AppAlert',
        '//AppAlert',
        '\\AppAlert',
        '\\\\server\\share\\AppAlert',
        'C:/AppAlert',
        'c:\\AppAlert',
        'C:AppAlert',
        'ui/C:',
        'ui/x/\\AppAlert',
        '\\\\?\\C:\\AppAlert',
        '//?/C:/AppAlert',
    ])('rejects %j as absolute', (input) => {
        expect(parseComponentPath(input)).toEqual({
            error: ComponentPathError.Absolute,
        });
    });

    test.each([
        'ui/../C:/AppAlert',
        'ui\\..\\C:\\AppAlert',
        'x/../D:Foo/AppAlert',
        'ui/x/../../C:/AppAlert',
    ])('rejects %j, which resolves to a drive letter', (input) => {
        expect(parseComponentPath(input)).toEqual({
            error: ComponentPathError.Absolute,
        });
    });
});
