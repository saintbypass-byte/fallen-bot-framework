import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { JsonStore } from '../database/json-store.js';
import { databasePath } from '../utils/paths.js';

const store = new JsonStore(databasePath('moderation.json'), { records: {} });
const ALL_TELEGRAM_PERMISSIONS = {
  can_send_messages: true, can_send_audios: true, can_send_documents: true, can_send_photos: true,
  can_send_videos: true, can_send_video_notes: true, can_send_voice_notes: true, can_send_polls: true,
  can_send_other_messages: true, can_add_web_page_previews: true, can_change_info: false,
  can_invite_users: true, can_pin_messages: false, can_manage_topics: false,
};

function recordKey(context, userId) {
  return `${context.platform}:${context.chatId}:${userId}`;
}

function cleanId(value, platform) {
  if (!value) return null;
  if (platform === 'whatsapp') {
    if (value.includes('@')) return value;
    const digits = value.replace(/\D/g, '');
    return digits ? `${digits}@s.whatsapp.net` : null;
  }
  const id = String(value).replace(/^@/, '');
  return /^\d+$/.test(id) ? id : null;
}

function resolveTarget(context, args = []) {
  const replied = context.platform === 'telegram'
    ? context.raw?.message?.reply_to_message?.from?.id
    : context.raw?.message?.extendedTextMessage?.contextInfo?.participant;
  if (replied) return { userId: String(replied), reason: args.join(' ') || 'No reason provided' };
  const target = cleanId(args[0], context.platform);
  if (target) return { userId: target, reason: args.slice(1).join(' ') || 'No reason provided' };
  return { userId: context.sender, reason: args.join(' ') || 'No reason provided' };
}

function ensureGroup(context) {
  if (!context.isGroup) throw new Error('Moderation commands can only be used inside a group.');
}

function ensureModerator(context) {
  if (!context.isOwner && !context.isAdmin) throw new Error('Only group admins or the bot owner can use moderation commands.');
}

async function applyTelegramMute(context, userId, until) {
  if (context.platform !== 'telegram') return;
  await context.client.api.restrictChatMember(Number(context.chatId), Number(userId), {
    permissions: { can_send_messages: false },
    until_date: Math.floor(until / 1000),
    use_independent_chat_permissions: true,
  });
}

async function applyTelegramUnmute(context, userId) {
  if (context.platform !== 'telegram') return;
  await context.client.api.restrictChatMember(Number(context.chatId), Number(userId), {
    permissions: ALL_TELEGRAM_PERMISSIONS,
    use_independent_chat_permissions: true,
  });
}

async function setMute(context, userId, durationMinutes) {
  const now = Date.now();
  const duration = Math.min(Math.max(durationMinutes, 1), context.config.moderation.maxMuteMinutes);
  const mutedUntil = now + duration * 60_000;
  await applyTelegramMute(context, userId, mutedUntil);
  await store.update((data) => {
    const key = recordKey(context, userId);
    data.records[key] ??= { warnings: [] };
    data.records[key].mutedUntil = mutedUntil;
  });
  return mutedUntil;
}

async function issueWarning(context, userId, reason) {
  const result = await store.update(async (data) => {
    const key = recordKey(context, userId);
    data.records[key] ??= { warnings: [] };
    const record = data.records[key];
    record.warnings.push({ id: randomUUID(), reason, by: context.sender, at: new Date().toISOString() });
    record.warnings = record.warnings.slice(-context.config.moderation.maxStoredWarningsPerUser);
    return { count: record.warnings.length };
  });
  let mutedUntil = 0;
  if (result.count >= context.config.moderation.warningLimit) {
    mutedUntil = await setMute(context, userId, context.config.moderation.muteDurationMinutes);
  }
  return { ...result, mutedUntil };
}

export default async function moderationPlugin(app) {
  if (!app.config.moderation.enabled) return;
  await store.load();

  const muteGuard = async (context) => {
      if (!context.isGroup) return false;
      const key = recordKey(context, context.sender);
      const record = (await store.load()).records[key];
      if (!record?.mutedUntil) return false;
      if (record.mutedUntil <= Date.now()) {
        await store.update((data) => { if (data.records[key]) data.records[key].mutedUntil = 0; });
        if (context.platform === 'telegram') await applyTelegramUnmute(context, context.sender).catch(() => undefined);
        return false;
      }
      // Telegram is natively restricted. WhatsApp uses safe soft-mute enforcement
      // by deleting messages because WhatsApp has no per-member send restriction.
      try { await context.deleteMessage?.(); } catch { /* missing delete permission should not crash the bot */ }
      return true;
  };
  app.moderation = { beforeMessage: muteGuard, warnUser: (context, userId, reason) => issueWarning(context, userId, reason), muteUser: setMute };
  app.messageGuards ??= [];
  app.messageGuards.push(muteGuard);

  app.commands.push({
    name: 'warn', aliases: [], category: 'Moderation', description: 'Warn a member and auto-mute at the limit.', permission: 'public',
    async execute(context) {
      ensureGroup(context); ensureModerator(context);
      const { userId, reason } = resolveTarget(context, context.args);
      if (!userId || userId === context.sender) throw new Error('Reply to a member or provide their user ID/number.');
      const result = await issueWarning(context, userId, reason);
      if (result.mutedUntil) {
        const until = result.mutedUntil;
        return context.reply(`⚠️ ${userId} reached ${result.count} warnings and was muted until ${new Date(until).toLocaleString()}.`);
      }
      return context.reply(`⚠️ Warning ${result.count}/${context.config.moderation.warningLimit} issued to ${userId}.\nReason: ${reason}`);
    },
  });

  app.commands.push({
    name: 'warnings', aliases: ['warns'], category: 'Moderation', description: 'View warnings for a member.', permission: 'public',
    async execute(context) {
      ensureGroup(context); ensureModerator(context);
      const { userId } = resolveTarget(context, context.args);
      const record = (await store.load()).records[recordKey(context, userId)];
      if (!record?.warnings?.length) return context.reply(`No warnings found for ${userId}.`);
      return context.reply(record.warnings.map((warning, index) => `${index + 1}. ${warning.reason} — ${warning.at}`).join('\n'));
    },
  });

  app.commands.push({
    name: 'mute', aliases: [], category: 'Moderation', description: 'Mute a member for a number of minutes.', permission: 'public',
    async execute(context) {
      ensureGroup(context); ensureModerator(context);
      const { userId } = resolveTarget(context, context.args);
      const numericDuration = context.args.find((value) => /^\d+$/.test(value));
      const duration = Number(numericDuration || context.config.moderation.muteDurationMinutes);
      const until = await setMute(context, userId, duration);
      return context.reply(`🔇 ${userId} muted until ${new Date(until).toLocaleString()}.`);
    },
  });

  app.commands.push({
    name: 'unmute', aliases: [], category: 'Moderation', description: 'Remove a member mute.', permission: 'public',
    async execute(context) {
      ensureGroup(context); ensureModerator(context);
      const { userId } = resolveTarget(context, context.args);
      await applyTelegramUnmute(context, userId);
      await store.update((data) => {
        const key = recordKey(context, userId);
        data.records[key] ??= { warnings: [] };
        data.records[key].mutedUntil = 0;
      });
      return context.reply(`🔊 ${userId} has been unmuted.`);
    },
  });

  app.commands.push({
    name: 'clearwarnings', aliases: ['clearwarns'], category: 'Moderation', description: 'Clear a member’s warning history.', permission: 'public',
    async execute(context) {
      ensureGroup(context); ensureModerator(context);
      const { userId } = resolveTarget(context, context.args);
      await store.update((data) => { delete data.records[recordKey(context, userId)]; });
      return context.reply(`✅ Warning history cleared for ${userId}.`);
    },
  });

  app.logger.info(`Moderation plugin loaded: auto-mute after ${app.config.moderation.warningLimit} warnings`);
}
