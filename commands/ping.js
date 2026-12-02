export default {
  name: 'ping', aliases: [], category: 'General', description: 'Check whether FALLEN is online.', permission: 'public',
  async execute({ reply }) { await reply('🏴‍☠️ Pong! FALLEN is online.'); },
};
