import { InputFile } from 'grammy';
import { fileURLToPath } from 'node:url';
import { ownerCommand } from '../utils/owner-command.js';

const pairingImagePath = fileURLToPath(new URL('../assets/pairing-card.png', import.meta.url));

function normalizePhone(value) {
  return String(value || '').replace(/\D/g, '');
}

export default ownerCommand(
  'wa-pair',
  'Request a WhatsApp pairing code and send it privately in Telegram.',
  async ({ reply, args, app, config, raw }) => {
    if (!config.platforms.whatsapp.enabled) {
      await reply('WhatsApp is disabled. Set WA_ENABLED=true and redeploy before pairing.');
      return;
    }

    const whatsapp = app.whatsapp;
    if (!whatsapp?.requestPairingCode) {
      await reply('WhatsApp is not ready yet. Wait for the service to finish starting, then try again.');
      return;
    }

    if (whatsapp.registered) {
      await reply('WhatsApp is already paired. Use the existing auth session or remove it before pairing another number.');
      return;
    }

    const phone = normalizePhone(args[0] || config.bot.ownerNumber);
    if (!phone || phone.length < 7 || phone.length > 15) {
      await reply(`Usage: ${config.command.prefix}wa-pair <country-code-number>\nExample: ${config.command.prefix}wa-pair 263714373922`);
      return;
    }

    await raw?.replyWithChatAction?.('typing');
    const progress = await reply('⏳ Preparing WhatsApp pairing…');
    await new Promise((resolve) => setTimeout(resolve, 900));
    await raw?.replyWithChatAction?.('typing');
    let code;
    let pairingError;
    for (let attempt = 0; attempt < 2 && !code; attempt += 1) {
      try {
        code = await app.whatsapp.requestPairingCode(phone);
      } catch (error) {
        pairingError = error;
        app.whatsapp.lastPairingError = error?.message || String(error);
        if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }
    if (!code) {
      const detail = pairingError?.message ? `\nDetails: ${pairingError.message}` : '';
      const retry = 'Wait 10 seconds for WhatsApp to reconnect, then send .wa-pair <country-code-number> again.';
      if (progress?.message_id && raw?.api?.editMessageText) {
        await raw.api.editMessageText(raw.chat.id, progress.message_id, `❌ WhatsApp pairing is not ready.${detail}\n\n${retry}`);
      } else {
        await reply(`❌ WhatsApp pairing is not ready.${detail}\n\n${retry}`);
      }
      return;
    }
    app.whatsapp.lastPairingError = null;
    if (raw?.replyWithPhoto) {
      try {
        await raw.replyWithPhoto(new InputFile(pairingImagePath), { caption: '✦ FALLEN WhatsApp pairing is ready ✦' });
      } catch (error) {
        app.events?.emit('bot.error', { type: 'telegram.pairing-image', error, occurredAt: new Date().toISOString() });
      }
    }
    const message = `🔐 WhatsApp pairing code: ${code}\n\nOn your phone: WhatsApp → Settings → Linked devices → Link a device → Link with phone number instead.\nEnter this code before it expires.`;
    if (progress?.message_id && raw?.api?.editMessageText) {
      await raw.api.editMessageText(raw.chat.id, progress.message_id, message);
    } else {
      await reply(message);
    }
  },
);
