import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { logger } from '../utils/logger.js';

export async function loadPlugins(directory, app) {
  const files = (await readdir(directory)).filter((file) => file.endsWith('.js'));
  for (const file of files) {
    try {
      const module = await import(`${pathToFileURL(path.join(directory, file)).href}?v=${Date.now()}`);
      if (typeof module.default === 'function') await module.default(app);
      logger.info({ file }, 'Plugin loaded');
    } catch (error) { logger.error({ err: error, file }, 'Plugin failed to load'); }
  }
}
