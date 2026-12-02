import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-menu', 'Explain menu customization.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply('Edit utils/format.js for layout and config.js for emojis, styles, and descriptions.');
});
