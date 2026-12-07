import makeWASocket, { Browsers, DisconnectReason, fetchLatestWaWebVersion, useMultiFileAuthState } from 'baileys';
import qrcode from 'qrcode-terminal';
import { logger } from '../utils/logger.js';
import config from '../config.js';
import { routeMessage } from '../core/router.js';
import { stats } from '../utils/stats.js';
import { whatsappAuthPath } from '../utils/paths.js';

export async function startWhatsApp(commands, app) {
  const { state, saveCreds } = await useMultiFileAuthState(whatsappAuthPath);
  let version;
  try {
    const latest = await fetchLatestWaWebVersion();
    version = latest.version;
    logger.info({ version, isLatest: latest.isLatest }, 'Using the latest WhatsApp Web version for Baileys');
  } catch (error) {
    logger.warn({ err: error }, 'Could not fetch the latest WhatsApp Web version; using Baileys defaults');
  }
  const socket = makeWASocket({
    auth: state,
    browser: Browsers.macOS('Chrome'),
    ...(version ? { version } : {}),
    printQRInTerminal: false,
    logger,
  });
  const knownChats = app.whatsapp?.chats || new Map();
  const pairingState = app.pairingState || { phone: null, resolve: null, reject: null, timer: null };
  app.pairingState = pairingState;
  app.whatsapp = {
    socket,
    chats: knownChats,
    status: state.creds.registered ? 'connecting' : 'waiting_for_pairing',
    authPath: whatsappAuthPath,
    storageDir: process.env.STORAGE_DIR || 'project directory',
    persistentStorageConfigured: process.env.PERSISTENT_STORAGE === 'true',
    lastConnectionAt: null,
    lastDisconnectAt: null,
    lastDisconnectReason: null,
    lastPairingError: null,
    pairingReady: false,
    get registered() { return Boolean(state.creds.registered); },
    requestPairingCode: (phone) => {
      if (state.creds.registered) throw new Error('WhatsApp is already registered');
      const normalizedPhone = String(phone || '').replace(/\D/g, '');
      if (!normalizedPhone) throw new Error('A phone number with country code is required');
      if (pairingState.resolve) throw new Error('A pairing request is already pending');
      pairingState.phone = normalizedPhone;
      return new Promise((resolve, reject) => {
        pairingState.resolve = resolve;
        pairingState.reject = reject;
        pairingState.timer = setTimeout(() => {
          pairingState.phone = null;
          pairingState.resolve = null;
          pairingState.reject = null;
          pairingState.timer = null;
          reject(new Error('Timed out waiting for WhatsApp pairing socket'));
        }, 20000);
        if (app.whatsapp.pairingReady) void issuePairingCode();
      });
    },
  };
  async function issuePairingCode() {
    if (!pairingState.phone || state.creds.registered || !app.whatsapp?.pairingReady) return;
    const phone = pairingState.phone;
    try {
      const code = await socket.requestPairingCode(phone);
      clearTimeout(pairingState.timer);
      pairingState.phone = null;
      pairingState.timer = null;
      const resolve = pairingState.resolve;
      pairingState.resolve = null;
      pairingState.reject = null;
      app.whatsapp.lastPairingError = null;
      logger.info('WhatsApp pairing code generated for the owner');
      resolve?.(code);
    } catch (error) {
      app.whatsapp.lastPairingError = error?.message || String(error);
      if (error?.output?.statusCode === DisconnectReason.loggedOut) {
        clearTimeout(pairingState.timer);
        pairingState.phone = null;
        pairingState.timer = null;
        const reject = pairingState.reject;
        pairingState.resolve = null;
        pairingState.reject = null;
        reject?.(error);
      }
    }
  }
  socket.ev.on('creds.update', saveCreds);
  socket.ev.on('group-participants.update', async ({ id, participants, action }) => {
    if (action !== 'add' && action !== 'remove') return;
    for (const participant of participants) {
      const number = participant.split('@')[0];
      app.events?.emit(action === 'add' ? 'member.joined' : 'member.left', {
        platform: 'whatsapp', chatId: id, userId: participant, userName: `@${number}`,
        groupName: id, mention: participant, send: (text) => socket.sendMessage(id, { text, mentions: [participant] }),
        occurredAt: new Date().toISOString(),
      });
    }
  });
  socket.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (qr && config.platforms.whatsapp.authMode === 'qr') qrcode.generate(qr, { small: true });
    if (qr && config.platforms.whatsapp.authMode === 'pairing' && !state.creds.registered) {
      app.whatsapp.status = 'waiting_for_pairing';
      app.whatsapp.pairingReady = true;
      logger.info('WhatsApp is waiting for pairing. Use the owner-only Telegram command .wa-pair <country-code-number>.');
      app.events?.emit('system.log', { event: 'whatsapp.waiting_for_pairing', details: { authMode: config.platforms.whatsapp.authMode } });
      void issuePairingCode();
    }
    if (connection === 'open') {
      app.whatsapp.status = 'connected';
      app.whatsapp.lastConnectionAt = new Date().toISOString();
      logger.info('WhatsApp connected');
      app.events?.emit('system.log', { event: 'whatsapp.connected', details: {} });
    }
    if (connection === 'close') {
      app.whatsapp.status = 'disconnected';
      app.whatsapp.pairingReady = false;
      app.whatsapp.lastDisconnectAt = new Date().toISOString();
      const status = lastDisconnect?.error?.output?.statusCode;
      app.whatsapp.lastDisconnectReason = status || 'connection closed';
      app.events?.emit('system.log', { event: 'whatsapp.disconnected', details: { reason: status || 'connection closed' } });
      if (status !== DisconnectReason.loggedOut) {
        logger.warn('WhatsApp disconnected; reconnecting');
        setTimeout(() => startWhatsApp(commands, app), config.runtime.reconnectDelayMs);
      } else {
        const error = new Error('WhatsApp logged out; delete auth/whatsapp and log in again');
        logger.error(error.message);
        app.events?.emit('bot.error', { type: 'whatsapp.logout', error, occurredAt: new Date().toISOString() });
      }
    }
  });
  socket.ev.on('messages.upsert', async ({ messages }) => {
    for (const message of messages) {
      if (!message.message) continue;
      const text = message.message.conversation || message.message.extendedTextMessage?.text || '';
      // Outgoing messages are normally ignored to prevent reply loops. Allow only
      // explicit bot commands from the paired account's own phone/device.
      if (message.key.fromMe && !text.trim().startsWith(config.command.prefix)) continue;
      stats.increment('received');
      const jid = message.key.remoteJid;
      if (jid && jid !== 'status@broadcast') {
        app.whatsapp.chats.set(jid, { jid, lastSeenAt: new Date().toISOString() });
      }
      const pairedJid = state.creds.me?.id?.split(':')[0] || `${config.bot.ownerNumber}@s.whatsapp.net`;
      const sender = message.key.fromMe ? pairedJid : (message.key.participant || jid);
      const ownerJid = `${config.bot.ownerNumber}@s.whatsapp.net`;
      let isAdmin = false;
      if (jid?.endsWith('@g.us')) {
        try {
          const metadata = await socket.groupMetadata(jid);
          isAdmin = metadata.participants.find((participant) => participant.id === sender)?.admin != null;
        } catch (error) { logger.debug({ err: error, jid }, 'Could not read WhatsApp group permissions'); }
      }
      const context = {
        platform: 'whatsapp', text, sender, chatId: jid, isGroup: jid?.endsWith('@g.us'), isAdmin, config,
        isOwner: message.key.fromMe || sender === ownerJid || sender.replace(/\D/g, '') === config.bot.ownerNumber,
        raw: message, client: socket, messageKey: message.key,
        reply: (content) => socket.sendMessage(jid, { text: content }),
        deleteMessage: () => socket.sendMessage(jid, { delete: message.key }),
      };
      let blocked = false;
      for (const guard of app.messageGuards || []) {
        if (await guard(context)) { blocked = true; break; }
      }
      if (blocked) continue;
      const handled = await routeMessage(context, commands, app);
      if (handled) stats.increment('handled');
    }
  });
  return socket;
}
