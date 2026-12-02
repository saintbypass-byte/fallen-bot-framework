import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-uptime', 'Show current process uptime.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(`Process uptime: ${Math.floor(process.uptime())} seconds`);
});
