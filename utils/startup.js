import config from '../config.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function showStartup() {
  const frames = ['◐', '◓', '◑', '◒'];
  const lines = [
    `\x1b[35m${config.branding.emojis.crown} ${config.bot.name} ${config.branding.emojis.crown}\x1b[0m`,
    `${config.bot.theme} theme • v${config.bot.version}`,
    'Loading core modules',
  ];
  console.log(`\n${lines[0]}\n${lines[1]}`);
  process.stdout.write(`${lines[2]} `);
  for (let i = 0; i < 8; i += 1) {
    process.stdout.write(`\b${frames[i % frames.length]}`);
    await sleep(80);
  }
  process.stdout.write('\b✓\n\n');
}
