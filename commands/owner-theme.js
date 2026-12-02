import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-theme', 'Show active theme and branding.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(`Theme: ${config.bot.theme}\nProfile: ${config.bot.profile}`);
});
