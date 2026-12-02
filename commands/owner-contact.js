import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-contact', 'Show configured owner contact.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(`${config.bot.ownerName}\nWhatsApp: ${config.bot.ownerNumber}\nTelegram ID: ${config.bot.ownerTelegramId || 'not configured'}`);
});
