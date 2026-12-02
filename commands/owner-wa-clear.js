import { mkdir, rm } from 'node:fs/promises';
import { whatsappAuthPath } from '../utils/paths.js';
import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand(
  'wa-clear',
  'Clear the WhatsApp session so the account can be paired again.',
  async ({ reply, args, app, config }) => {
    if (String(args[0] || '').toLowerCase() !== 'confirm') {
      await reply(`⚠️ This logs out and deletes the WhatsApp session.\nType ${config.command.prefix}wa-clear confirm to continue.`);
      return;
    }

    try {
      app.whatsapp?.socket?.end?.(new Error('WhatsApp session cleared by owner'));
    } catch {
      // The session files are still cleared below.
    }

    await rm(whatsappAuthPath, { recursive: true, force: true });
    await mkdir(whatsappAuthPath, { recursive: true });
    if (app.whatsapp) {
      app.whatsapp.status = 'waiting_for_pairing';
      app.whatsapp.lastPairingError = null;
    }
    await reply(`✅ WhatsApp session cleared from ${whatsappAuthPath}.\nRestart the service, then use ${config.command.prefix}wa-pair <country-code-number> to pair again.`);
  },
);
