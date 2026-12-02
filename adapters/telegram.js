import { Bot } from 'grammy';
import config from '../config.js';
import { logger } from '../utils/logger.js';
import { routeMessage } from '../core/router.js';
import { stats } from '../utils/stats.js';
import { attachSystemLog } from '../utils/system-log.js';

export async function startTelegram(commands, app) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) { logger.warn('Telegram disabled: TELEGRAM_BOT_TOKEN is missing'); return null; }
  const bot = new Bot(token);
  attachSystemLog(bot, app);
  bot.on('chat_member', async (ctx) => {
    const oldStatus = ctx.chatMember.old_chat_member.status;
    const newStatus = ctx.chatMember.new_chat_member.status;
    const joined = ['left', 'kicked'].includes(oldStatus) && ['member', 'administrator', 'creator'].includes(newStatus);
    const left = ['member', 'administrator', 'creator'].includes(oldStatus) && ['left', 'kicked'].includes(newStatus);
    if (!joined && !left) return;
    const member = ctx.chatMember.new_chat_member.user || ctx.chatMember.old_chat_member.user;
    app.events?.emit(joined ? 'member.joined' : 'member.left', {
      platform: 'telegram', chatId: String(ctx.chat.id), userId: String(member.id),
      userName: [member.first_name, member.last_name].filter(Boolean).join(' ') || member.username || String(member.id),
      groupName: ctx.chat.title || String(ctx.chat.id), mention: member.username ? `@${member.username}` : member.first_name,
      send: (text) => ctx.api.sendMessage(ctx.chat.id, text), occurredAt: new Date().toISOString(),
    });
  });
  bot.on('message:text', async (ctx) => {
    stats.increment('received');
    const ownerId = String(config.bot.ownerTelegramId || '');
    const isPrivateOwner = ctx.chat.type === 'private' && ownerId && String(ctx.from.id) === ownerId;
    const rawText = ctx.message.text.trim();
    const text = rawText.startsWith('/')
      ? `${config.command.prefix}${rawText.slice(1)}`
      : (isPrivateOwner && /^wa-pair(?:\s|$)/i.test(rawText) ? `${config.command.prefix}${rawText}` : rawText);
    let isAdmin = false;
    if (ctx.chat.type === 'group' || ctx.chat.type === 'supergroup') {
      try {
        const member = await ctx.getChatMember(ctx.from.id);
        isAdmin = member.status === 'administrator' || member.status === 'creator';
      } catch (error) { logger.debug({ err: error, chatId: ctx.chat.id }, 'Could not read Telegram group permissions'); }
    }
    const context = {
      platform: 'telegram', text, sender: String(ctx.from.id), chatId: String(ctx.chat.id),
      isGroup: ctx.chat.type === 'group' || ctx.chat.type === 'supergroup', isAdmin,
      isOwner: ownerId && String(ctx.from.id) === ownerId, config, raw: ctx, client: bot,
      reply: (content) => ctx.reply(content), deleteMessage: () => ctx.deleteMessage(),
    };
    let blocked = false;
    for (const guard of app.messageGuards || []) {
      if (await guard(context)) { blocked = true; break; }
    }
    if (blocked) return;
    const handled = await routeMessage(context, commands, app);
    if (handled) stats.increment('handled');
  });
  bot.catch((error) => {
    stats.increment('errors');
    logger.error({ err: error }, 'Telegram update failed');
    app.events?.emit('bot.error', { type: 'telegram.update', error, occurredAt: new Date().toISOString() });
  });
  try {
    await bot.api.setMyDescription(config.bot.description);
    await bot.api.setMyShortDescription(config.bot.profile.slice(0, 120));
  } catch (error) {
    logger.warn({ err: error }, 'Could not update Telegram bot profile; continuing with polling');
  }
  bot.start({ onStart: (info) => {
    logger.info(`Telegram connected as @${info.username}`);
    app.events?.emit('system.log', { event: 'service.started_or_restarted', alert: true, details: {
      telegram: `@${info.username}`,
      renderService: process.env.RENDER_SERVICE_NAME || 'fallen-bot',
    } });
  } });
  return bot;
}
