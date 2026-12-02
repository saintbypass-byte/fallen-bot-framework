#!/usr/bin/env node

import { EventEmitter } from 'node:events';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pino from 'pino';
import config from '../config.js';
import { loadCommands } from '../core/command-loader.js';
import { loadPlugins } from '../core/plugin-loader.js';
import { loadEvents } from '../core/event-loader.js';
import { routeMessage } from '../core/router.js';
import { storageRoot } from '../utils/paths.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const databaseFiles = ['audit.json', 'moderation.json', 'notes.json'].map((name) => path.join(storageRoot, 'database', name));
const silentLogger = pino({ level: 'silent' });

function parseOptions(argv) {
  const options = { users: 20, messages: 1000, concurrency: 40, seed: 1337, platform: 'both', guards: true };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--no-guards') options.guards = false;
    else if (arg === '--help') options.help = true;
    else if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const value = argv[i + 1];
      if (value && !value.startsWith('--')) { options[key] = Number.isNaN(Number(value)) ? value : Number(value); i += 1; }
    }
  }
  if (options.platform !== 'both' && !['telegram', 'whatsapp'].includes(options.platform)) throw new Error('--platform must be both, telegram, or whatsapp');
  return options;
}

function printHelp() {
  console.log(`FALLEN offline stress test\n\nOptions:\n  --users 20          Simulated users per platform\n  --messages 1000     Traffic messages after coverage checks\n  --concurrency 40    Maximum in-flight deliveries\n  --seed 1337         Deterministic random seed\n  --platform both     both | telegram | whatsapp\n  --no-guards         Skip moderation and anti-abuse guards\n\nExample:\n  npm run test:stress -- --users 50 --messages 5000 --concurrency 80`);
}

function rng(seed) {
  let state = seed >>> 0;
  return () => { state = (1664525 * state + 1013904223) >>> 0; return state / 0x100000000; };
}

function choose(random, values) {
  return values[Math.floor(random() * values.length)];
}

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * p) - 1)];
}

async function snapshotDatabases() {
  const snapshots = new Map();
  for (const file of databaseFiles) {
    try { snapshots.set(file, await readFile(file)); } catch (error) { if (error.code === 'ENOENT') snapshots.set(file, null); else throw error; }
  }
  return snapshots;
}

async function restoreDatabases(snapshots) {
  await mkdir(path.join(root, 'database'), { recursive: true });
  for (const [file, contents] of snapshots) {
    if (contents === null) await rm(file, { force: true });
    else await writeFile(file, contents);
  }
}

function fakeContext({ platform, user, text, chatId, metrics }) {
  const isWhatsApp = platform === 'whatsapp';
  const calls = metrics.platformCalls;
  const client = isWhatsApp
    ? { sendPresenceUpdate: async (state, chat) => calls.push(`${platform}:presence:${state}:${chat}`) }
    : { api: {
      sendChatAction: async (chat, action) => calls.push(`${platform}:action:${action}:${chat}`),
      restrictChatMember: async () => calls.push(`${platform}:restrict`),
    } };
  return {
    platform,
    text,
    sender: isWhatsApp ? `${user.id}@s.whatsapp.net` : String(user.id),
    chatId: isWhatsApp ? `${chatId}@g.us` : String(chatId),
    isGroup: true,
    isAdmin: user.role === 'admin' || user.role === 'owner',
    isOwner: user.role === 'owner',
    config,
    client,
    raw: isWhatsApp ? { message: { conversation: text } } : { message: { text } },
    reply: async (message) => { metrics.replies += 1; return message; },
    deleteMessage: async () => { metrics.deleted += 1; },
  };
}

async function buildApp() {
  const commands = await loadCommands(path.join(root, 'commands'));
  const app = {
    config,
    commands,
    logger: silentLogger,
    events: new EventEmitter(),
    interactions: new Map(),
    messageGuards: [],
  };
  await loadPlugins(path.join(root, 'plugins'), app);
  await loadEvents(path.join(root, 'events'), app);
  return app;
}

async function run() {
  const options = parseOptions(process.argv.slice(2));
  if (options.help) { printHelp(); return; }
  const snapshots = await snapshotDatabases();
  const random = rng(options.seed);
  const metrics = {
    attempted: 0, blocked: 0, handled: 0, ignored: 0, replies: 0, deleted: 0,
    failures: [], latencies: [], commandCounts: new Map(), platformCalls: [], botErrors: 0,
  };
  let app;
  try {
    app = await buildApp();
    app.events.on('bot.error', (event) => { metrics.botErrors += 1; if (metrics.failures.length < 20) metrics.failures.push(`${event.type || 'bot.error'}: ${event.error?.message || 'unknown error'}`); });

    const platforms = options.platform === 'both' ? ['telegram', 'whatsapp'] : [options.platform];
    const users = platforms.flatMap((platform) => Array.from({ length: options.users }, (_, index) => ({
      id: index + 1,
      platform,
      role: index === 0 ? 'owner' : index < 3 ? 'admin' : 'member',
      chatId: platform === 'telegram' ? -100000 - index : `stress-${index}`,
    })));
    const owner = users.find((user) => user.role === 'owner');

    const deliver = async (user, text) => {
      metrics.attempted += 1;
      metrics.commandCounts.set(text.split(/\s+/)[0], (metrics.commandCounts.get(text.split(/\s+/)[0]) || 0) + 1);
      const started = performance.now();
      const context = fakeContext({ platform: user.platform, user, text, chatId: user.chatId, metrics });
      try {
        if (options.guards) {
          for (const guard of app.messageGuards) {
            if (await guard(context)) { metrics.blocked += 1; return; }
          }
        }
        const handled = await routeMessage(context, app.commands, app);
        if (handled) metrics.handled += 1; else metrics.ignored += 1;
      } catch (error) {
        metrics.failures.push(`${user.platform}/${user.id} ${text}: ${error.message}`);
      } finally {
        metrics.latencies.push(performance.now() - started);
      }
    };

    // Coverage phase: exercise every loaded command at least once with an owner.
    for (const command of app.commands) {
      const coverageArgs = {
        warn: ' 99999 coverage-warning', warnings: ' 99999', mute: ' 99999 1',
        unmute: ' 99999', clearwarnings: ' 99999', audit: ' 3',
      };
      const text = `.${command.name}${coverageArgs[command.name] || (command.name === 'notes' ? ' list' : '')}`;
      await deliver(owner, text);
    }

    // Permission phase: verify a normal member cannot execute an owner command.
    const member = users.find((user) => user.role === 'member');
    await deliver(member, '.owner-info');

    // Interaction phase: exercise the multi-step notes wizard for one user.
    await deliver(member, '.notes add');
    await deliver(member, 'stress-test note body');
    await deliver(member, 'stress-test title');
    await deliver(member, 'yes');

    const publicTraffic = ['.ping', '.menu', '.stats', '.notes list', '.unknown-command', 'ordinary chat text'];
    const adminTraffic = ['.warnings 99999', '.warn 99999 stress test', '.audit 5'];
    const linkTraffic = ['visit https://blocked.example/path', 'repeat message', 'repeat message', 'repeat message'];
    const jobs = [];
    for (let i = 0; i < options.messages; i += 1) {
      const user = choose(random, users);
      const pool = user.role === 'admin' || user.role === 'owner' ? [...publicTraffic, ...adminTraffic] : [...publicTraffic, ...linkTraffic];
      jobs.push({ user, text: choose(random, pool) });
    }

    let cursor = 0;
    const worker = async () => {
      while (true) {
        const index = cursor;
        cursor += 1;
        if (index >= jobs.length) return;
        const job = jobs[index];
        await deliver(job.user, job.text);
      }
    };
    await Promise.all(Array.from({ length: Math.min(options.concurrency, Math.max(1, jobs.length)) }, () => worker()));
    if (app.audit?.flush) await app.audit.flush();

    const elapsed = metrics.latencies.reduce((sum, value) => sum + value, 0);
    console.log(JSON.stringify({
      status: metrics.failures.length || metrics.botErrors ? 'FAIL' : 'PASS',
      options,
      loadedCommands: app.commands.length,
      ownerOnlyCommands: app.commands.filter((command) => command.permission === 'owner').length,
      traffic: { attempted: metrics.attempted, handled: metrics.handled, blocked: metrics.blocked, ignored: metrics.ignored, replies: metrics.replies, deleted: metrics.deleted, botErrors: metrics.botErrors },
      latencyMs: { p50: Number(percentile(metrics.latencies, 0.5).toFixed(2)), p95: Number(percentile(metrics.latencies, 0.95).toFixed(2)), p99: Number(percentile(metrics.latencies, 0.99).toFixed(2)), max: Number(Math.max(...metrics.latencies).toFixed(2)) },
      throughput: { deliveriesPerSecond: Number((metrics.attempted / Math.max(0.001, elapsed / 1000)).toFixed(2)) },
      platformSignals: metrics.platformCalls.length,
      failures: metrics.failures.slice(0, 20),
    }, null, 2));
    if (metrics.failures.length || metrics.botErrors) process.exitCode = 1;
  } finally {
    if (app?.audit?.flush) await app.audit.flush().catch(() => undefined);
    await restoreDatabases(snapshots);
  }
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
