import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-plugins', 'Show the plugin extension location.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply('Plugins are loaded from plugins/. Review startup logs for the loaded plugin list.');
});
