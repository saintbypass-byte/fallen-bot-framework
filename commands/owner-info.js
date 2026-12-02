import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-info', 'Show owner identity and bot profile.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(`Owner: ${config.bot.ownerName}\nNumber: ${config.bot.ownerNumber}\nProfile: ${config.bot.profile}`);
});
