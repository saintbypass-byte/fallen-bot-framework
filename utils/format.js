import config from '../config.js';
import { stats } from './stats.js';

export function brand(text) {
  const { title } = config.branding.styles;
  return `${title.repeat(3)} ${config.branding.emojis.crown} ${config.bot.name} ${title.repeat(3)}\n${text}`;
}

export function interpolate(text, values) {
  return text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? `{${key}}`);
}

export function formatUptime(seconds) {
  const d = Math.floor(seconds / 86400); seconds %= 86400;
  const h = Math.floor(seconds / 3600); seconds %= 3600;
  const m = Math.floor(seconds / 60); const s = Math.floor(seconds % 60);
  return `${d}d ${h}h ${m}m ${s}s`;
}

export function formatMenu(commands, platform) {
  const runtime = stats.snapshot();
  const memory = process.memoryUsage();
  const ramMb = Math.round(memory.rss / 1024 / 1024);
  const enabledCommands = commands.filter((item) => item.enabled !== false).length;
  const groups = new Map();
  const categoryIcons = { System: '⚙️', General: '✦', Productivity: '📝', Fun: '♣️', Moderation: '🛡️', Owner: '👑' };
  for (const command of commands.filter((item) => item.enabled !== false)) {
    if (!groups.has(command.category)) groups.set(command.category, []);
    groups.get(command.category).push(command);
  }
  const categoryOrder = ['System', 'General', 'Productivity', 'Fun', 'Moderation', 'Owner'];
  const sortedGroups = [...groups.entries()].sort(([a], [b]) => {
    const ai = categoryOrder.indexOf(a); const bi = categoryOrder.indexOf(b);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi) || a.localeCompare(b);
  });
  const width = 36;
  const line = config.branding.styles.footer.repeat(width);
  const title = `${config.branding.emojis.crown} ${config.bot.name} ${config.branding.emojis.crown}`;
  const lines = [
    `╭${'═'.repeat(width - 2)}╮`,
    `│${title.padStart(Math.floor((width - 2 + title.length) / 2)).padEnd(width - 2)}│`,
    `│ ${config.bot.theme} • v${config.bot.version}`.padEnd(width - 1) + '│',
    `╰${'═'.repeat(width - 2)}╯`,
    `${config.branding.emojis.spark} ${config.bot.description}`,
    `╰─ ${config.branding.emojis.ok} ${platform} command center ─╯`,
    `📊 Uptime: ${formatUptime(runtime.uptimeSeconds)}  •  RAM: ${ramMb} MB`,
    `⚡ Commands: ${enabledCommands}  •  Received: ${runtime.received}  •  Handled: ${runtime.handled}`,
  ];
  let number = 1;
  for (const [category, items] of sortedGroups) {
    const icon = categoryIcons[category] || config.branding.emojis.spark;
    lines.push(`\n┏━ ${icon} ${category.toUpperCase()} ${'━'.repeat(Math.max(2, width - category.length - 10))}┓`);
    for (const item of items) {
      const aliases = item.aliases?.length ? ` [${item.aliases.join(', ')}]` : '';
      const lock = item.permission === 'owner' ? ' 🔒' : '';
      lines.push(`┃ ${String(number).padStart(2, '0')}. ${config.command.prefix}${item.name}${lock}${aliases}`);
      if (config.branding.menu.showDescriptions) lines.push(`┃     ${item.description}`);
      number += 1;
    }
    lines.push(`┗${'━'.repeat(width - 2)}┛`);
  }
  lines.push(`\n${line}`);
  lines.push(`${config.branding.emojis.crown} ${number - 1} commands  •  Prefix: ${config.command.prefix}`);
  lines.push(`Use ${config.command.prefix}wa-status to check WhatsApp or ${config.command.prefix}wa-pair to pair.`);
  return lines.join('\n');
}
