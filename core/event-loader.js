import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { logger } from '../utils/logger.js';

export async function loadEvents(directory, app) {
  const files = (await readdir(directory)).filter((file) => file.endsWith('.js'));
  for (const file of files) {
    try {
      const module = await import(`${pathToFileURL(path.join(directory, file)).href}?v=${Date.now()}`);
      if (typeof module.default === 'function') await module.default(app);
    } catch (error) { logger.error({ err: error, file }, 'Event handler failed to load'); }
  }
}
