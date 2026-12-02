export default {
  name: 'owner', aliases: [], category: 'Owner', description: 'Show the configured owner identity.', permission: 'owner',
  async execute({ reply, config }) { await reply(`${config.branding.emojis.crown} Owner: ${config.bot.ownerName}\\nNumber: ${config.bot.ownerNumber}`); },
};
