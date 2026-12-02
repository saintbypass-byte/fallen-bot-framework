import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-memory', 'Show process memory usage.', async ({ reply, config, commands, args, stats, isOwner }) => {
  const memory = process.memoryUsage(); await reply(`RSS: ${Math.round(memory.rss / 1024 / 1024)}MB\nHeap used: ${Math.round(memory.heapUsed / 1024 / 1024)}MB`);
});
