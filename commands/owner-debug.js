import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-debug', 'Show debugging guidance.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply('Set LOG_LEVEL=debug in .env, restart FALLEN, reproduce the issue, then inspect the terminal logs.');
});
