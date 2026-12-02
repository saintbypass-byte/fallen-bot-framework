import config from '../config.js';
import { interpolate } from '../utils/format.js';
import { logger } from '../utils/logger.js';
import { startProcessing } from '../utils/processing.js';

export async function routeMessage(context, commands, app = {}) {
  const text = context.text?.trim() || '';
  app.events?.emit('message.received', {
    platform: context.platform,
    sender: context.sender,
    text,
    receivedAt: new Date().toISOString(),
  });
  const interactionKey = `${context.platform}:${context.sender}`;
  const pending = app.interactions?.get(interactionKey);
  if (pending && !text.startsWith(config.command.prefix)) {
    try {
      await pending.handle({ ...context, app, interactionKey });
    } catch (error) {
      logger.error({ err: error, platform: context.platform }, 'Interaction failed');
      app.events?.emit('bot.error', { type: 'interaction', platform: context.platform, sender: context.sender, error, occurredAt: new Date().toISOString() });
      app.interactions.delete(interactionKey);
      await context.reply(config.branding.messages.error);
    }
    return true;
  }
  const prefix = config.command.prefix;
  if (!text.startsWith(prefix)) return false;
  const [rawName, ...args] = text.slice(prefix.length).trim().split(/\s+/);
  if (!rawName) return false;
  const name = config.command.caseSensitive ? rawName : rawName.toLowerCase();
  const command = commands.find((item) => item.enabled !== false && ([item.name, ...(item.aliases || [])].map((v) => config.command.caseSensitive ? v : v.toLowerCase())).includes(name));
  if (!command) {
    await context.reply(interpolate(config.branding.messages.unknown, { prefix }));
    return true;
  }
  const ownerOnly = command.permission === 'owner' || config.permissions.ownerOnlyCommands.includes(command.name);
  if (ownerOnly && !context.isOwner) {
    await context.reply(config.branding.messages.unauthorized);
    return true;
  }
  const stopProcessing = await startProcessing(context);
  try {
    await command.execute({ ...context, args, command, commands, config, app, interactionKey });
    app.events?.emit('command.executed', {
      platform: context.platform,
      sender: context.sender,
      command: command.name,
      args,
      occurredAt: new Date().toISOString(),
    });
  } catch (error) {
    logger.error({ err: error, command: command.name, platform: context.platform }, 'Command failed');
    app.events?.emit('bot.error', { type: 'command', platform: context.platform, sender: context.sender, command: command.name, error, occurredAt: new Date().toISOString() });
    await context.reply(config.branding.messages.error);
  } finally {
    await stopProcessing();
  }
  return true;
}
