import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-maintenance', 'Show maintenance guidance.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply('Maintenance checklist: npm install, npm run check, review logs, back up database/, and protect auth/.');
});
