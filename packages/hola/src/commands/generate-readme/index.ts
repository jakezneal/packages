import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const placeholder = '{{HOLA_OUTPUT}}';

const generatorDir = fileURLToPath(new URL('.', import.meta.url));
const holaDir = resolve(generatorDir, '../../..');

// jiti's register entry triggers Node's DEP0205 deprecation warning, so run its CLI instead
const jitiCli = resolve(
    dirname(createRequire(import.meta.url).resolve('jiti/package.json')),
    'lib/jiti-cli.mjs',
);

const generate = (): void => {
    const template = readFileSync(resolve(generatorDir, 'README.md'), 'utf8');

    if (!template.includes(placeholder)) {
        throw new Error(
            `The README template has no ${placeholder} placeholder`,
        );
    }

    // Runs the entry directly because the package manager's script banner differs between versions
    const output = execFileSync(
        process.execPath,
        [jitiCli, resolve(holaDir, 'src/index.ts'), '--help'],
        {
            cwd: holaDir,
            encoding: 'utf8',
            env: { ...process.env, NO_COLOR: '1' },
            stdio: ['ignore', 'pipe', 'inherit'],
        },
    );

    const commandOutput = output
        .split(/\r?\n/)
        .map((line) => line.trimEnd())
        .join('\n')
        .replace(/^\n+|\n+$/g, '');

    if (commandOutput === '') {
        throw new Error('Hola printed no help output');
    }

    writeFileSync(
        resolve(holaDir, 'README.md'),
        template.replace(placeholder, () => commandOutput),
    );
};

try {
    generate();
} catch (error: unknown) {
    console.error(error);
    process.exitCode = 1;
}
