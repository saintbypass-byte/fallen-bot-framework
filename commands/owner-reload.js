import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-reload', 'Explain the safe reload procedure.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply('For a clean reload, stop the process and run npm start again. Use npm run dev during development.');
});
