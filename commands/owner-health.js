import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-health', 'Run a basic framework health check.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(`Health: OK\nCommands loaded: ${commands.length}\nUptime: ${Math.floor(process.uptime())}s`);
});
