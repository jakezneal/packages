import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, inject, test } from 'vitest';

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const readManifest = (): Record<string, unknown> => {
    const manifest: unknown = JSON.parse(
        readFileSync(join(inject('holaPackage'), 'package.json'), 'utf-8'),
    );

    if (!isRecord(manifest)) {
        throw new Error('package.json is not an object');
    }

    return manifest;
};

const collectStrings = (value: unknown): string[] => {
    if (typeof value === 'string') {
        return [value];
    }

    if (isRecord(value)) {
        return Object.values(value).flatMap(collectStrings);
    }

    return [];
};

const collectKeys = (value: unknown): string[] => {
    if (!isRecord(value)) {
        return [];
    }

    return Object.entries(value).flatMap(([key, child]) => [
        key,
        ...collectKeys(child),
    ]);
};

const manifest = readManifest();
const entryPaths = [
    manifest.bin,
    manifest.main,
    manifest.module,
    manifest.types,
    manifest.exports,
].flatMap(collectStrings);

describe('package manifest', () => {
    test('every path it points at exists in the build', () => {
        expect(entryPaths.length).toBeGreaterThan(0);

        for (const entryPath of entryPaths) {
            expect(
                existsSync(join(inject('holaPackage'), entryPath)),
                entryPath,
            ).toBe(true);
        }
    });

    test('ships ESM only', () => {
        expect(manifest.type).toBe('module');
        expect(collectKeys(manifest.exports)).not.toContain('require');

        for (const entryPath of entryPaths) {
            expect(entryPath, entryPath).not.toMatch(/\.(cjs|d\.cts|d\.ts)$/);
        }

        const exportsMap = manifest.exports;

        expect(isRecord(exportsMap)).toBe(true);

        if (isRecord(exportsMap)) {
            for (const [subpath, conditions] of Object.entries(exportsMap)) {
                expect(
                    Object.keys(isRecord(conditions) ? conditions : {})[0],
                    subpath,
                ).toBe('types');
            }
        }
    });

    test('the bin file starts with the Node shebang and is executable', () => {
        const bin = manifest.bin;

        expect(isRecord(bin)).toBe(true);

        if (isRecord(bin)) {
            const binPath = join(inject('holaPackage'), String(bin.hola));

            expect(
                readFileSync(binPath, 'utf-8').startsWith(
                    '#!/usr/bin/env node\n',
                ),
            ).toBe(true);
            expect(statSync(binPath).mode & 0o111).not.toBe(0);
        }
    });
});
