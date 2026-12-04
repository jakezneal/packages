import { loadConfig } from 'c12';
import { existsSync } from 'fs';
import { resolve } from 'pathe';
import type { HolaConfig } from './types';

export const loadHolaConfig = async (): Promise<{
    config: HolaConfig;
    configFileFound: boolean;
}> => {
    const { config, configFile, cwd } = await loadConfig<HolaConfig>({
        name: 'hola',
        configFile: '.hola.config',
    });

    return {
        config,
        // c12 returns the unresolved configFile name when no file matches
        configFileFound:
            configFile !== undefined &&
            existsSync(resolve(cwd ?? process.cwd(), configFile)),
    };
};

const config = async (): Promise<HolaConfig> => (await loadHolaConfig()).config;

export default config;
