import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JsonStore } from '../database/json-store.js';
import { databasePath } from '../utils/paths.js';

const store = new JsonStore(databasePath('audit.json'), { events: [] });
const pendingWrites = new Set();
const MAX_EVENTS = 5000;

function track(write) {
  pendingWrites.add(write);
  write.finally(() => pendingWrites.delete(write)).catch(() => undefined);
}

function writeAudit(entry) {
  const write = store.update((data) => {
    data.events.push(entry);
    if (data.events.length > MAX_EVENTS) data.events.splice(0, data.events.length - MAX_EVENTS);
  });
  track(write);
}

function safeError(error) {
  return { name: error?.name || 'Error', message: error?.message || String(error), stack: error?.stack };
}

export default async function auditLogHandler(app) {
  await store.load();

  app.events.on('message.received', (event) => writeAudit({
    kind: 'message', platform: event.platform, sender: event.sender, text: event.text, occurredAt: event.receivedAt,
  }));

  app.events.on('command.executed', (event) => writeAudit({
    kind: 'command', platform: event.platform, sender: event.sender, command: event.command, args: event.args, occurredAt: event.occurredAt,
  }));

  app.events.on('bot.error', (event) => writeAudit({
    kind: 'error', type: event.type, platform: event.platform, sender: event.sender, command: event.command,
    error: safeError(event.error), occurredAt: event.occurredAt,
  }));

  app.audit = {
    store,
    async flush() { await Promise.all([...pendingWrites]); },
    async recent(limit = 10, kind) {
      await this.flush();
      const events = (await store.load()).events;
      return events.filter((event) => !kind || event.kind === kind).slice(-limit).reverse();
    },
  };
  app.logger.info('Audit event handler loaded');
}
