import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-broadcast', 'Preview a broadcast without sending it.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(`Broadcast preview (not sent):\n${args.join(' ') || 'No message supplied'}`);
});
