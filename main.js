import path from 'node:path';
import { EventEmitter } from 'node:events';
import { fileURLToPath } from 'node:url';
import config from './config.js';
import { logger } from './utils/logger.js';
import { loadCommands } from './core/command-loader.js';
import { loadPlugins } from './core/plugin-loader.js';
import { loadEvents } from './core/event-loader.js';
import { startWhatsApp } from './adapters/whatsapp.js';
import { startTelegram } from './adapters/telegram.js';
import { showStartup } from './utils/startup.js';
import { startHealthServer } from './utils/health-server.js';

const root = path.dirname(fileURLToPath(import.meta.url));
let runtimeApp;

async function alertAndExit(event, error, code = 1) {
  try {
    await runtimeApp?.systemLog?.alert(event, { error: error?.message || error || 'process event' });
  } finally {
    process.exit(code);
  }
}

process.once('SIGTERM', () => void alertAndExit('service.shutdown_or_restart', null, 0));
process.once('uncaughtException', (error) => void alertAndExit('service.uncaught_exception', error));

async function start() {
  await showStartup();
  logger.info(`Starting ${config.bot.name} v${config.bot.version} • ${config.bot.theme}`);
  const commands = await loadCommands(path.join(root, 'commands'));
  // Plugins may register commands and short-lived per-user interactions here.
  const app = { config, commands, logger, events: new EventEmitter(), interactions: new Map(), messageGuards: [], state: { status: 'starting' } };
  runtimeApp = app;
  await loadPlugins(path.join(root, 'plugins'), app);
  await loadEvents(path.join(root, 'events'), app);
  startHealthServer(app);
  logger.info({ commands: commands.map((command) => command.name) }, 'Commands loaded');
  if (config.platforms.whatsapp.enabled) await startWhatsApp(commands, app);
  if (config.platforms.telegram.enabled) await startTelegram(commands, app);
  app.state.status = 'running';
}

start().catch(async (error) => {
  logger.fatal({ err: error }, 'FALLEN failed to start');
  await runtimeApp?.systemLog?.alert('service.failed_to_start', { error: error?.message || error });
  process.exitCode = 1;
});
