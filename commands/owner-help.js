import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-help', 'Show owner-only commands.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(commands.filter((item) => item.permission === 'owner').map((item) => `.${item.name} — ${item.description}`).join('\n'));
});
