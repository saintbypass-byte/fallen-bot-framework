import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-moderation', 'Show moderation thresholds.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(`Warnings before mute: ${config.moderation.warningLimit}\nMute duration: ${config.moderation.muteDurationMinutes} minutes`);
});
