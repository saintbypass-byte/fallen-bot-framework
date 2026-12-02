import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-platforms', 'Show enabled platforms.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(`WhatsApp: ${config.platforms.whatsapp.enabled ? 'enabled' : 'disabled'}\nTelegram: ${config.platforms.telegram.enabled ? 'enabled' : 'disabled'}`);
});
