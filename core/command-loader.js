import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { logger } from '../utils/logger.js';

export async function loadCommands(directory) {
  const commands = [];
  const files = (await readdir(directory)).filter((file) => file.endsWith('.js'));
  for (const file of files) {
    try {
      const module = await import(`${pathToFileURL(path.join(directory, file)).href}?v=${Date.now()}`);
      if (!module.default?.name || typeof module.default.execute !== 'function') {
        logger.warn({ file }, 'Skipped invalid command module');
        continue;
      }
      commands.push({ enabled: true, category: 'General', aliases: [], permission: 'public', ...module.default });
    } catch (error) {
      logger.error({ err: error, file }, 'Failed to load command');
    }
  }
  return commands;
}
