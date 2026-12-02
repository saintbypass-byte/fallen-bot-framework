import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-database', 'Show database locations.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply('Local stores: database/audit.json, database/moderation.json, and database/notes.json.');
});
