import config from '../config.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const bars = ['▱▱▱▱▱', '▰▱▱▱▱', '▰▰▱▱▱', '▰▰▰▱▱', '▰▰▰▰▱', '▰▰▰▰▰'];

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
  let progressMessage;
  let frame = 0;
  if (config.processing.showBar) {
    try {
      progressMessage = await context.reply(`⏳ ${bars[0]} Processing…`);
    } catch {
      progressMessage = null;
    }
  }
  const timer = setInterval(() => {
    if (stopped) return;
    void signal(context, 'composing');
    if (!progressMessage) return;
    frame = (frame + 1) % bars.length;
    const text = `⏳ ${bars[frame]} Processing…`;
    if (context.platform === 'telegram') {
      void context.client?.api?.editMessageText(context.chatId, progressMessage.message_id, text).catch(() => undefined);
    } else if (context.platform === 'whatsapp' && progressMessage.key) {
      void context.client?.sendMessage(context.chatId, { text, edit: progressMessage.key }).catch(() => undefined);
    }
  }, config.processing.animationIntervalMs || config.processing.intervalMs);
  timer.unref?.();
  return async () => {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    if (context.platform === 'whatsapp') await signal(context, 'paused');
    try {
      if (progressMessage?.message_id && context.platform === 'telegram') {
        await context.client?.api?.deleteMessage(context.chatId, progressMessage.message_id);
      } else if (progressMessage?.key && context.platform === 'whatsapp') {
        await context.client?.sendMessage(context.chatId, { delete: progressMessage.key });
      }
    } catch {
      // Progress cleanup is best effort and must not affect the command result.
    }
    // Telegram typing actions naturally expire; no stop API call is needed.
    await sleep(0);
  };
}
