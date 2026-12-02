import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-auth', 'Show authentication mode without exposing credentials.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(`WhatsApp login mode: ${config.platforms.whatsapp.authMode}\nTelegram token: ${process.env.TELEGRAM_BOT_TOKEN ? 'configured' : 'missing'}`);
});
