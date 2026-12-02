import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-check', 'Verify owner permission handling.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(`Owner permission layer: active\nCurrent user: ${isOwner ? 'owner' : 'not owner'}`);
});
