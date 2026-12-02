import { stats } from '../utils/stats.js';
import { formatUptime } from '../utils/format.js';

export default {
  name: 'stats', aliases: ['uptime'], category: 'System', description: 'Show uptime and message statistics.', permission: 'public',
  async execute({ reply }) { const data = stats.snapshot(); await reply(`Uptime: ${formatUptime(data.uptimeSeconds)}\nReceived: ${data.received}\nHandled: ${data.handled}\nErrors: ${data.errors}`); },
};
