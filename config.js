import 'dotenv/config';

const envBoolean = (name, fallback) => process.env[name] === undefined ? fallback : process.env[name].toLowerCase() === 'true';

/**
 * Central customization file.
 * Keep secrets in .env; edit this file for the bot's identity and behavior.
 */
export default {
  bot: {
    name: 'FALLEN',
    version: '1.0.0 BETA',
    theme: 'black clover',
    ownerName: process.env.OWNER_NAME || 'fallen.saint',
    ownerNumber: process.env.OWNER_NUMBER || '263714373922', // WhatsApp format without + or spaces
    ownerTelegramId: process.env.OWNER_TELEGRAM_ID || '',
    description: 'A modular Black Clover themed bot framework.',
    profile: 'FALLEN • Black Clover themed automation',
    startupImage: './assets/startup.jpg',
  },
  command: {
    prefix: process.env.COMMAND_PREFIX || '.',
    caseSensitive: false,
    defaultPermission: 'public', // public | owner
  },
  branding: {
    emojis: { crown: '♣️', spark: '✦', divider: '━', bullet: '•', ok: '✅', error: '❌' },
    styles: { title: '═', box: '┈', footer: '─' },
    menu: { columns: 2, showDescriptions: true, showPlatform: true },
    messages: {
      welcome: 'Welcome to {name}, {user}! Type {prefix}menu to see what I can do.',
      unauthorized: 'This command is reserved for the owner.',
      unknown: 'Unknown command. Try {prefix}menu.',
      error: 'Something went wrong while running that command.',
    },
  },
  platforms: {
    whatsapp: { enabled: envBoolean('WA_ENABLED', true), authMode: process.env.WA_AUTH_MODE || 'pairing' }, // pairing | qr
    telegram: { enabled: envBoolean('TELEGRAM_ENABLED', true) },
  },
  permissions: { ownerOnlyCommands: ['owner', 'reload'] },
  moderation: {
    enabled: true,
    warningLimit: 3,
    muteDurationMinutes: 10,
    maxMuteMinutes: 24 * 60,
    maxStoredWarningsPerUser: 25,
  },
  antiAbuse: {
    enabled: true,
    deleteLinks: true,
    allowedDomains: [],
    maxMessages: 6,
    windowSeconds: 10,
    duplicateLimit: 3,
    duplicateWindowSeconds: 30,
    actionCooldownSeconds: 15,
    exemptAdmins: true,
  },
  greetings: {
    enabled: true,
    mentionUser: true,
    welcome: '✦ 𝑮𝒓𝒊𝒎𝒐𝒊𝒓𝒆 𝑨𝒄𝒄𝒆𝒑𝒕𝒆𝒅 ✦\nWelcome, {user}, to {group}!\nMay your magic grow stronger with every battle. ♣️',
    goodbye: '✦ 𝑮𝒓𝒊𝒎𝒐𝒊𝒓𝒆 𝑪𝒍𝒐𝒔𝒆𝒅 ✦\n{user} has left {group}.\nThe squad will remember your presence. 🌙',
  },
  processing: { enabled: true, showBar: true, intervalMs: 3500, animationIntervalMs: 650 },
  runtime: { reconnectDelayMs: 5000, logLevel: process.env.LOG_LEVEL || 'info' },
};
