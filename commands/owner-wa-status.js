import { readdir } from 'node:fs/promises';
import { ownerCommand } from '../utils/owner-command.js';

const labels = {
  connected: '✅ Connected',
  connecting: '🔄 Connecting',
  waiting_for_pairing: '🔐 Waiting for pairing',
  disconnected: '❌ Disconnected',
};

export default ownerCommand(
  'wa-status',
  'Show WhatsApp connection, local session, and persistence status.',
  async ({ reply, app, config }) => {
    const whatsapp = app.whatsapp;
    if (!whatsapp) {
      await reply('WhatsApp is disabled or has not started. Set WA_ENABLED=true and redeploy.');
      return;
    }

    let sessionFiles = 0;
    try {
      const entries = await readdir(whatsapp.authPath, { withFileTypes: true });
      sessionFiles = entries.filter((entry) => entry.isFile()).length;
    } catch {
      sessionFiles = 0;
    }

    const sessionPresent = sessionFiles > 0 || whatsapp.registered;
    const connection = labels[whatsapp.status] || `❔ ${whatsapp.status || 'Unknown'}`;
    const persistent = whatsapp.persistentStorageConfigured ? '✅ Configured' : '⚠️ Not configured';
    const backup = '❌ Not configured';
    const prefix = config.command.prefix;

    await reply([
      '✦ WhatsApp status ✦',
      `Connection: ${connection}`,
      `Registered session: ${sessionPresent ? '✅ Present' : '❌ Not found'}`,
      `Session files: ${sessionFiles}`,
      `Known chats this runtime: ${whatsapp.chats?.size || 0}`,
      `Storage path: ${whatsapp.authPath}`,
      `Persistent storage flag: ${persistent}`,
      `External session backup: ${backup}`,
      whatsapp.lastConnectionAt ? `Last connected: ${whatsapp.lastConnectionAt}` : null,
      whatsapp.lastDisconnectAt ? `Last disconnected: ${whatsapp.lastDisconnectAt}` : null,
      whatsapp.lastDisconnectReason ? `Last disconnect reason: ${whatsapp.lastDisconnectReason}` : null,
      whatsapp.lastPairingError ? `Last pairing error: ${whatsapp.lastPairingError}` : null,
      '',
      whatsapp.persistentStorageConfigured
        ? 'The auth files are on the configured persistent mount, but no separate cloud backup is enabled.'
        : `Render Free storage is ephemeral. Add a paid persistent disk, set PERSISTENT_STORAGE=true, and mount it at ${whatsapp.storageDir} to keep this session across restarts.`,
      `Use ${prefix}wa-pair <country-code-number> if no session is present.`,
    ].filter(Boolean).join('\n'));
  },
);
