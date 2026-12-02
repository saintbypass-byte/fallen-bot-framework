import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-sessions', 'Show authentication session locations.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply('WhatsApp session: auth/whatsapp/\nTelegram credentials: .env only.');
});
