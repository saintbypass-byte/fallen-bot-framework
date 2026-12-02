import config from '../config.js';
import { interpolate } from '../utils/format.js';

function groupLabel(event) {
  if (event.groupName && !event.groupName.endsWith('@g.us')) return event.groupName;
  return 'the FALLEN squad';
}

function render(template, event) {
  const user = config.greetings.mentionUser ? (event.mention || event.userName) : event.userName;
  return interpolate(template, {
    user: user || 'new mage',
    group: groupLabel(event),
    name: config.bot.name,
    theme: config.bot.theme,
  });
}

export default async function welcomeGoodbyePlugin(app) {
  if (!config.greetings.enabled) return;

  app.events.on('member.joined', async (event) => {
    try {
      await event.send(render(config.greetings.welcome, event));
      app.logger.info({ platform: event.platform, chatId: event.chatId, userId: event.userId }, 'Welcome greeting sent');
    } catch (error) {
      app.logger.error({ err: error, platform: event.platform }, 'Welcome greeting failed');
      app.events.emit('bot.error', { type: 'greeting.welcome', platform: event.platform, error, occurredAt: new Date().toISOString() });
    }
  });

  app.events.on('member.left', async (event) => {
    try {
      await event.send(render(config.greetings.goodbye, event));
      app.logger.info({ platform: event.platform, chatId: event.chatId, userId: event.userId }, 'Goodbye greeting sent');
    } catch (error) {
      app.logger.error({ err: error, platform: event.platform }, 'Goodbye greeting failed');
      app.events.emit('bot.error', { type: 'greeting.goodbye', platform: event.platform, error, occurredAt: new Date().toISOString() });
    }
  });

  app.logger.info('Anime welcome and goodbye greetings loaded');
}
