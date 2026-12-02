import { ownerCommand } from '../utils/owner-command.js';
import { stats } from '../utils/stats.js';

export default ownerCommand('owner-stats', 'Show runtime statistics.', async ({ reply, config, commands, args, isOwner }) => {
  await reply(JSON.stringify(stats.snapshot(), null, 2));
});
