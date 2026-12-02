import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-antispam', 'Show anti-abuse thresholds.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(`Max messages: ${config.antiAbuse.maxMessages}/${config.antiAbuse.windowSeconds}s\nDuplicate limit: ${config.antiAbuse.duplicateLimit}`);
});
