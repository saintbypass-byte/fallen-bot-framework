import { formatMenu } from '../utils/format.js';

export default {
  name: 'menu', aliases: ['help', 'commands'], category: 'System', description: 'Show all enabled commands.', permission: 'public',
  async execute({ reply, commands, platform }) { await reply(formatMenu(commands, platform)); },
};
