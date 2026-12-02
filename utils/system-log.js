const DEFAULT_CHANNEL = '@systemlogssf';

function safe(value) {
  return String(value ?? '')
    .replace(/bot\d{6,}:[A-Za-z0-9_-]+/gi, '[telegram-token-redacted]')
    .replace(/(token|secret|password|authorization|cookie)\s*[:=]\s*[^\s,]+/gi, '$1=[redacted]')
    .replace(/https?:\/\/[^\s]+/gi, '[url-redacted]')
    .slice(0, 500);
}

function formatEvent(event, details = {}) {
  const time = new Date().toISOString();
  const lines = [`✦ FALLEN SYSTEM LOG ✦`, `Time: ${time}`, `Event: ${safe(event)}`];
  for (const [key, value] of Object.entries(details)) {
    if (value === undefined || value === null || value === '') continue;
    lines.push(`${key}: ${safe(value)}`);
  }
  return lines.join('\n');
}

export function attachSystemLog(bot, app) {
  const enabled = process.env.SYSTEM_LOG_ENABLED !== 'false';
  const chatId = process.env.SYSTEM_LOG_CHAT_ID || DEFAULT_CHANNEL;
  let queue = Promise.resolve();

  const send = (event, details = {}) => {
    if (!enabled || !chatId) return;
    const text = formatEvent(event, details);
    queue = queue
      .then(() => bot.api.sendMessage(chatId, text, { disable_web_page_preview: true }))
      .catch((error) => app.logger.warn({ err: error }, 'System log delivery failed'));
  };

  app.systemLog = { send, chatId };
  app.events?.on('command.executed', (event) => send('command.executed', {
    platform: event.platform,
    command: event.command,
  }));
  app.events?.on('bot.error', (event) => send('bot.error', {
    type: event.type,
    platform: event.platform,
    command: event.command,
    error: event.error?.message || event.error,
  }));
  app.events?.on('system.log', (event) => send(event.event || 'system.event', event.details));
  send('telegram.log_bridge_ready', { channel: chatId });
  return app.systemLog;
}
