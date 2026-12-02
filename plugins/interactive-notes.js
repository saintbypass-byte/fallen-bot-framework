import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { JsonStore } from '../database/json-store.js';
import { databasePath } from '../utils/paths.js';

const store = new JsonStore(databasePath('notes.json'), { notes: [] });
const pendingTimers = new Map();

function userKey(context) {
  return `${context.platform}:${context.sender}`;
}

function visibleNotes(data, context) {
  return data.notes.filter((note) => note.owner === userKey(context) || context.isOwner);
}

function cancelInteraction(app, key) {
  app.interactions.delete(key);
  const timer = pendingTimers.get(key);
  if (timer) clearTimeout(timer);
  pendingTimers.delete(key);
}

function startNoteWizard(context) {
  const { app, interactionKey, reply, platform, sender, isOwner } = context;
  cancelInteraction(app, interactionKey);
  const state = { step: 'body', body: '', title: '', expiresAt: Date.now() + 120_000 };

  app.interactions.set(interactionKey, {
    expiresAt: state.expiresAt,
    async handle(nextContext) {
      const text = nextContext.text.trim();
      if (Date.now() > state.expiresAt || /^cancel$/i.test(text)) {
        cancelInteraction(app, interactionKey);
        await nextContext.reply('Note creation cancelled or timed out.');
        return;
      }
      if (state.step === 'body') {
        state.body = text;
        state.step = 'title';
        await nextContext.reply('Now send a short title for this note.');
        return;
      }
      if (state.step === 'title') {
        state.title = text.slice(0, 80);
        state.step = 'confirm';
        await nextContext.reply(`Save this note?\n\n${state.title}\n${state.body}\n\nReply yes or no.`);
        return;
      }
      if (state.step === 'confirm') {
        if (/^no$/i.test(text)) {
          cancelInteraction(app, interactionKey);
          await nextContext.reply('Note discarded.');
          return;
        }
        if (!/^yes$/i.test(text)) {
          await nextContext.reply('Please reply `yes` to save or `no` to discard.');
          return;
        }
        const note = { id: randomUUID(), owner: `${platform}:${sender}`, title: state.title, body: state.body, createdAt: new Date().toISOString() };
        await store.update((data) => { data.notes.push(note); });
        cancelInteraction(app, interactionKey);
        await nextContext.reply(`Saved note ${note.id.slice(0, 8)}.`);
      }
    },
  });
  pendingTimers.set(interactionKey, setTimeout(() => cancelInteraction(app, interactionKey), 120_000));
  return reply('Send the note body. Reply `cancel` at any step to stop.');
}

export default async function interactiveNotesPlugin(app) {
  await store.load();

  app.commands.push({
    name: 'notes',
    aliases: ['note'],
    category: 'Productivity',
    description: 'Create and manage persistent private notes.',
    permission: 'public',
    async execute(context) {
      const { args, reply, interactionKey } = context;
      const [action, ...rest] = args;
      const actionName = (action || 'list').toLowerCase();

      if (actionName === 'add' || actionName === 'new') return startNoteWizard(context);
      if (actionName === 'cancel') {
        cancelInteraction(context.app, interactionKey);
        return reply('Any active note flow was cancelled.');
      }
      if (actionName === 'list') {
        const notes = visibleNotes(await store.load(), context);
        if (!notes.length) return reply('No saved notes yet. Use `.notes add` to create one.');
        return reply(notes.map((note, index) => `${index + 1}. [${note.id.slice(0, 8)}] ${note.title}\n   ${note.body}`).join('\n'));
      }
      if (actionName === 'delete' || actionName === 'remove') {
        const id = rest[0];
        if (!id) return reply('Usage: `.notes delete <id>`');
        const removed = await store.update((data) => {
          const before = data.notes.length;
          data.notes = data.notes.filter((note) => note.id !== id || (!context.isOwner && note.owner !== userKey(context)));
          return before !== data.notes.length;
        });
        return reply(removed ? 'Note deleted.' : 'Note not found or not owned by you.');
      }
      return reply('Usage: `.notes add`, `.notes list`, `.notes delete <id>`, or `.notes cancel`');
    },
  });

  app.interactiveNotes = { store };
  app.logger.info('Interactive notes plugin loaded');
}
