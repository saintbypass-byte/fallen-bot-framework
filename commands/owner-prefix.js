import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-prefix', 'Show the active command prefix.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(`Command prefix: ${config.command.prefix}`);
});
