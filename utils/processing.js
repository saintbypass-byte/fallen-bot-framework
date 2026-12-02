import config from '../config.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function signal(context, state) {
  try {
    if (context.platform === 'telegram') {
      await context.client?.api?.sendChatAction(context.chatId, 'typing');
    } else if (context.platform === 'whatsapp') {
      await context.client?.sendPresenceUpdate(state, context.chatId);
    }
  } catch {
    // Presence is optional. A permission/network failure must not break commands.
  }
}

/**
 * Starts a repeating platform-native processing indicator for a command.
 * The returned function stops it and is safe to call more than once.
 */
export async function startProcessing(context) {
  if (!config.processing.enabled || !context.chatId) return () => undefined;
  let stopped = false;
  await signal(context, 'composing');
  const timer = setInterval(() => {
    if (!stopped) void signal(context, 'composing');
  }, config.processing.intervalMs);
  timer.unref?.();
  return async () => {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    if (context.platform === 'whatsapp') await signal(context, 'paused');
    // Telegram typing actions naturally expire; no stop API call is needed.
    await sleep(0);
  };
}
