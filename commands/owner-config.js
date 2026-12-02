import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-config', 'Show safe non-secret configuration summary.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(JSON.stringify({ bot: config.bot, command: config.command, processing: config.processing }, null, 2));
});
