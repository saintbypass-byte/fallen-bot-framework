const linkPattern = /(?:https?:\/\/|www\.|t\.me\/|wa\.me\/|bit\.ly\/|tinyurl\.com\/)[^\s]+/i;
const activity = new Map();
const lastActions = new Map();

function keyFor(context) {
  return `${context.platform}:${context.chatId}:${context.sender}`;
}

function normalize(text) {
  return text.toLowerCase().replace(/https?:\/\/\S+/g, '<link>').replace(/\s+/g, ' ').trim();
}

function containsBlockedLink(text, allowedDomains) {
  if (!linkPattern.test(text)) return false;
  const urls = text.match(/(?:https?:\/\/|www\.)[^\s]+/gi) || [];
  return urls.some((raw) => {
    try {
      const url = new URL(raw.startsWith('www.') ? `https://${raw}` : raw);
      return !allowedDomains.some((domain) => url.hostname === domain || url.hostname.endsWith(`.${domain}`));
    } catch { return true; }
  });
}

function isSpam(context, settings) {
  const now = Date.now();
  const key = keyFor(context);
  const state = activity.get(key) || { messages: [], normalized: [] };
  const windowMs = settings.windowSeconds * 1000;
  const duplicateWindowMs = settings.duplicateWindowSeconds * 1000;
  state.messages = state.messages.filter((timestamp) => now - timestamp < windowMs);
  state.normalized = state.normalized.filter((item) => now - item.at < duplicateWindowMs);
  state.messages.push(now);
  state.normalized.push({ value: normalize(context.text), at: now });
  activity.set(key, state);

  const recentDuplicates = state.normalized.filter((item) => item.value === normalize(context.text)).length;
  return state.messages.length > settings.maxMessages || recentDuplicates >= settings.duplicateLimit;
}

export default async function antiAbusePlugin(app) {
  if (!app.config.antiAbuse.enabled) return;
  const settings = app.config.antiAbuse;

  const antiAbuseGuard = async (context) => {
    if (!context.isGroup) return false;
    if (settings.exemptAdmins && (context.isAdmin || context.isOwner)) return false;

    // If the moderation plugin already muted this user, let its guard handle it
    // and avoid adding repeated spam warnings during the mute period.
    if (app.moderation?.beforeMessage && await app.moderation.beforeMessage(context)) return true;

    const linkViolation = settings.deleteLinks && containsBlockedLink(context.text, settings.allowedDomains);
    const spamViolation = isSpam(context, settings);
    if (!linkViolation && !spamViolation) return false;

    try { await context.deleteMessage?.(); } catch { /* protection should continue even without delete permission */ }
    const actionKey = keyFor(context);
    const now = Date.now();
    const cooldown = settings.actionCooldownSeconds * 1000;
    if (now - (lastActions.get(actionKey) || 0) >= cooldown) {
      lastActions.set(actionKey, now);
      const reason = linkViolation ? 'Posted a blocked link' : 'Spam/flood detected';
      if (app.moderation?.warnUser) {
        const result = await app.moderation.warnUser(context, context.sender, reason);
        if (result.mutedUntil) await context.reply(`🚫 ${reason}. Auto-mute activated until ${new Date(result.mutedUntil).toLocaleString()}.`);
        else await context.reply(`🚫 ${reason}. Warning ${result.count}/${context.config.moderation.warningLimit}.`);
      } else {
        await context.reply(`🚫 ${linkViolation ? 'Links are not allowed here.' : 'Please slow down.'}`);
      }
    }
    return true;
  };

  app.messageGuards ??= [];
  app.messageGuards.push(antiAbuseGuard);
  app.logger.info('Anti-link and anti-spam protection loaded');
}
