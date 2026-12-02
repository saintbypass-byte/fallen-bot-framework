import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-commands', 'List every loaded command.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(commands.map((item) => `${item.permission === 'owner' ? '🔒' : '•'} ${item.name}`).join('\n'));
});
