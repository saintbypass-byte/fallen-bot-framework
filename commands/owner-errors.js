import { ownerCommand } from '../utils/owner-command.js';
import { stats } from '../utils/stats.js';

export default ownerCommand('owner-errors', 'Show error counter.', async ({ reply, config, commands, args, isOwner }) => {
  await reply(`Runtime errors recorded: ${stats.snapshot().errors}`);
});
