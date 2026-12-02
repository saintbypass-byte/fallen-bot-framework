import { ownerCommand } from '../utils/owner-command.js';

function normalizePhone(value) {
  return String(value || '').replace(/\D/g, '');
}

export default ownerCommand(
  'wa-pair',
  'Request a WhatsApp pairing code and send it privately in Telegram.',
  async ({ reply, args, app, config }) => {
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

    await reply('Requesting a WhatsApp pairing code. Keep WhatsApp open on your phone, then enter the code under Linked devices.');
    const code = await whatsapp.requestPairingCode(phone);
    await reply(`WhatsApp pairing code: ${code}\n\nOn your phone: WhatsApp → Settings → Linked devices → Link a device → Link with phone number instead.\nEnter this code before it expires.`);
  },
);
