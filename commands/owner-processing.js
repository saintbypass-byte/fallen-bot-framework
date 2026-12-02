import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-processing', 'Show processing animation settings.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(`Processing indicator: ${config.processing.enabled ? 'enabled' : 'disabled'}\nRefresh interval: ${config.processing.intervalMs}ms`);
});
