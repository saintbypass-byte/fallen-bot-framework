import { ownerCommand } from '../utils/owner-command.js';

export default ownerCommand('owner-events', 'Show the event extension location.', async ({ reply, config, commands, args, stats, isOwner }) => {
  await reply('Event handlers are loaded from events/. Runtime events use app.events.');
});
