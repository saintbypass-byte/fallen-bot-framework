import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-version', 'Show framework version.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(`${config.bot.name} v${config.bot.version}`);
});
