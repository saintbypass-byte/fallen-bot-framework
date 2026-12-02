import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-audit', 'Show audit log usage.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply('Use .audit, .audit 20 error, or .audit 20 command to inspect local audit records.');
});
