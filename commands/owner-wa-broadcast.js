import { ownerCommand } from '../utils/owner-command.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const MAX_RECIPIENTS = Number(process.env.BROADCAST_MAX_RECIPIENTS || 100);
const DELAY_MS = Number(process.env.BROADCAST_DELAY_MS || 1200);

function cleanMessage(args) {
  return args.join(' ').trim();
}

function displayChat(jid) {
  if (jid.endsWith('@g.us')) return `group ${jid.replace('@g.us', '')}`;
  return jid.replace('@s.whatsapp.net', '');
}

export default ownerCommand(
  'wa-broadcast',
  'Preview or send an announcement to chats seen by WhatsApp during this runtime.',
  async ({ reply, args, app, config }) => {
    if (!app.whatsapp?.socket) {
      await reply('WhatsApp is not available. Set WA_ENABLED=true and wait for it to connect.');
      return;
    }

    const confirmed = String(args[0] || '').toLowerCase() === 'confirm';
    const message = cleanMessage(confirmed ? args.slice(1) : args);
    if (!message) {
      await reply(`Usage:\n${config.command.prefix}wa-broadcast <announcement>  — preview only\n${config.command.prefix}wa-broadcast confirm <announcement>  — send it`);
      return;
    }

    const recipients = [...(app.whatsapp.chats?.keys?.() || [])]
      .filter((jid) => jid && jid !== 'status@broadcast')
      .slice(0, MAX_RECIPIENTS);

    const preview = [
      '✦ WhatsApp broadcast preview ✦',
      `Recipients: ${recipients.length}${app.whatsapp.chats?.size > MAX_RECIPIENTS ? ` (limited to ${MAX_RECIPIENTS})` : ''}`,
      `Message: ${message}`,
      '',
      recipients.length ? recipients.slice(0, 10).map(displayChat).join(', ') : 'No chats have been seen by this bot during the current runtime.',
    ].join('\n');

    if (!confirmed) {
      await reply(`${preview}\n\nNothing was sent. To send, use:\n${config.command.prefix}wa-broadcast confirm ${message}`);
      return;
    }

    if (!recipients.length) {
      await reply(`${preview}\n\nNothing was sent because there are no known WhatsApp chats.`);
      return;
    }

    await reply(`📣 Sending announcement to ${recipients.length} known WhatsApp chat(s) with a ${DELAY_MS}ms delay…`);
    let sent = 0;
    let failed = 0;
    for (const jid of recipients) {
      try {
        await app.whatsapp.socket.sendMessage(jid, { text: message });
        sent += 1;
      } catch (error) {
        failed += 1;
        app.events?.emit('bot.error', { type: 'whatsapp.broadcast', jid, error, occurredAt: new Date().toISOString() });
      }
      if (jid !== recipients[recipients.length - 1]) await sleep(DELAY_MS);
    }

    await reply(`✅ Broadcast complete\nSent: ${sent}\nFailed: ${failed}\nTarget scope: chats seen during this runtime only.`);
  },
);
