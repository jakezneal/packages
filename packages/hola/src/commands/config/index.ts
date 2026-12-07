import { log } from '@clack/prompts';
import { promptScope } from '@jakezneal/cli-kit';
import { defineCommand } from 'citty';
import { loadHolaConfig } from '../../config';

export default defineCommand({
    meta: {
        name: 'config',
        description: 'Output the current Hola config',
    },

    async run() {
        const { config, configFileFound } = await loadHolaConfig();

        await promptScope(async ({ intro, outro }) => {
            intro('Current Hola config:');

            if (!configFileFound) {
                log.error('No config file found');
                process.exitCode = 1;
            } else {
                log.info(JSON.stringify(config, null, 4));
            }

            outro('');
        });
    },
});
