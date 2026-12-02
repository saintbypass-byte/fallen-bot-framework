export default {
  name: 'audit',
  aliases: ['logs'],
  category: 'Owner',
  description: 'Inspect recent local audit events.',
  permission: 'owner',
  async execute({ reply, args, app }) {
    const limit = Math.min(Math.max(Number(args[0]) || 10, 1), 25);
    const kind = ['message', 'command', 'error'].includes(args[1]) ? args[1] : undefined;
    const events = await app.audit.recent(limit, kind);
    if (!events.length) return reply('No audit events recorded yet.');
    const lines = events.map((event) => {
      const time = new Date(event.occurredAt).toLocaleString();
      if (event.kind === 'message') return `[${time}] MESSAGE ${event.platform}/${event.sender}: ${event.text}`;
      if (event.kind === 'command') return `[${time}] COMMAND ${event.platform}/${event.sender}: ${event.command} ${(event.args || []).join(' ')}`;
      return `[${time}] ERROR ${event.type}: ${event.error?.message || 'Unknown error'}`;
    });
    await reply(lines.join('\n'));
  },
};
