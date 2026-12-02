import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-greetings', 'Show greeting plugin settings.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply(`Greetings: ${config.greetings.enabled ? 'enabled' : 'disabled'}\nMention users: ${config.greetings.mentionUser ? 'yes' : 'no'}`);
});
