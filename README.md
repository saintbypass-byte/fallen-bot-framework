# FALLEN Bot Framework

Version **1.0.0 BETA** — a beginner-friendly, modular Node.js foundation for **WhatsApp and Telegram** bots, themed for Black Clover.

## Requirements

- Node.js 20 or newer.
- A WhatsApp account for Baileys login.
- A Telegram bot token from [@BotFather](https://t.me/BotFather) if Telegram is enabled.

Baileys connects to WhatsApp Web and supports QR or pairing-code authentication. It is not an official Meta SDK, so use it responsibly and follow WhatsApp's terms. Telegram uses grammY and long polling.

## Install

```bash
cd fallen-bot
npm install
cp .env.example .env
npm start
```

The first run creates a local WhatsApp session under `auth/whatsapp/`. That directory is ignored by Git. Never send it to anyone or commit it. To force a new WhatsApp login, stop the bot, delete `auth/whatsapp/`, then run it again.

## Login

Set `WA_AUTH_MODE=pairing` to enable pairing-code login. When Telegram is enabled, send the owner-only command `.wa-pair <country-code-number>` to the bot, for example `.wa-pair 263714373922`. The bot sends the code back to the authorized Telegram owner. Enter it in WhatsApp under **Linked devices → Link a device → Link with phone number instead**. Set `WA_AUTH_MODE=qr` to print a QR code for scanning. The phone number must include the country code without `+`, spaces, or punctuation. Pairing codes are never written to logs by the framework.

For Telegram, create a bot with BotFather and put its token in `TELEGRAM_BOT_TOKEN`. Set `OWNER_TELEGRAM_ID` to your numeric Telegram user ID to enable Telegram owner-only commands.

The `.wa-pair` command is owner-only and works only after both `WA_ENABLED=true` and `TELEGRAM_ENABLED=true` are configured. Keep the server's `auth/whatsapp/` directory on persistent storage; it contains the WhatsApp session and must never be committed or shared.

## Central customization

Edit `config.js` for the bot name, version, theme, owner details, description, profile, prefix, menu styling, emojis, messages, permissions, startup image path, and authentication mode. The terminal startup animation lives in `utils/startup.js` and can be restyled there. Put secrets only in `.env`.

Important settings include:

```js
command: { prefix: '.', defaultPermission: 'public' }
platforms: { whatsapp: { enabled: true, authMode: 'pairing' }, telegram: { enabled: true } }
permissions: { ownerOnlyCommands: ['owner', 'reload'] }
```

## Add a command

Create a new file in `commands/`, for example `commands/hello.js`:

```js
export default {
  name: 'hello',
  aliases: ['hi'],
  category: 'Fun',
  description: 'Say hello.',
  permission: 'public', // change to owner for owner-only access
  async execute({ reply, args, config }) {
    const who = args.join(' ') || 'there';
    await reply(`${config.branding.emojis.spark} Hello, ${who}!`);
  },
};
```

Restart the bot after adding or editing a command. Disable a command by adding `enabled: false` to its export. Each command is isolated and receives a normalized context, so the same file works on both platforms.

## Plugins and events

A plugin is a function in `plugins/` that receives `{ config, commands, logger }` at startup:

```js
export default async function myPlugin(app) {
  app.logger.info('My plugin is active');
}
```

Event files in `events/` use the same function style. Use them for startup hooks, metrics, scheduled work, or integrations. For larger features, add a dedicated folder under `plugins/` and keep secrets in environment variables.

## Advanced example: interactive plugin with database support

The included `plugins/interactive-notes.js` demonstrates the full pattern. It adds a `.notes` command, stores records in `database/notes.json`, and keeps a short-lived per-user interaction in `app.interactions`. The wizard asks for the body, asks for a title, then asks for `yes` or `no` before saving. Because the router normalizes messages from both adapters, the same plugin works on WhatsApp and Telegram.

Try it with:

```text
.notes add
> Buy replacement keyboard switches
> Keyboard parts
> yes
.notes list
.notes delete <id>
```

The database helper uses a serialized write queue and an atomic temporary-file rename. That is appropriate for a small single-process starter bot. For high traffic or multiple bot processes, replace `database/json-store.js` with PostgreSQL, SQLite, or another transactional store while keeping the plugin's repository-style calls (`load`, `update`) behind the same interface.

The important design rules are:

1. Use a stable owner key such as `platform:sender` so WhatsApp and Telegram identities do not collide.
2. Put an expiry on every interaction and provide a `cancel` path so abandoned conversations do not remain in memory.
3. Validate each state explicitly. Do not treat every next message as the same kind of input.
4. Enforce ownership when reading and deleting records. Owner overrides should be deliberate.
5. Keep persistence in a separate store module so changing from JSON to SQL does not require rewriting the command flow.

## Audit event handler

`events/audit-log.js` is a runtime event handler that writes sanitized records to `database/audit.json`. The framework emits `message.received`, `command.executed`, and `bot.error` events. The handler keeps the most recent 5,000 records and stores error name, message, and stack separately from the original Error object.

The audit log is owner-only through the built-in command:

```text
.audit
.audit 20
.audit 20 error
.audit 10 command
```

To add another event type, emit it from the adapter or core layer:

```js
app.events.emit('payment.completed', {
  platform,
  sender,
  amount,
  occurredAt: new Date().toISOString(),
});
```

Then subscribe inside `events/audit-log.js` and map only the fields that are safe to persist. Do not write tokens, passwords, authentication sessions, or unredacted API responses to the audit file.

## Advanced moderation plugin

`plugins/moderation.js` adds persistent group moderation with these admin-only commands:

```text
.warn <user-id> <reason>
.warnings <user-id>
.mute <user-id> <minutes>
.unmute <user-id>
.clearwarnings <user-id>
```

You can also reply to a member's message and use the command without a user ID. For example, reply to a message with `.warn repeated spam`. The default escalation is three warnings followed by a ten-minute mute. Change the limits centrally in `config.js` under `moderation`.

Telegram uses `restrictChatMember` for a native mute. WhatsApp does not expose a safe per-member send-permission API through WhatsApp Web, so the plugin uses a soft mute: muted members' incoming messages are deleted until the mute expires. The plugin requires the bot to be an administrator with permission to delete messages, and Telegram requires permission to restrict members.

Moderation data is stored in `database/moderation.json`. Warning entries include the reason, moderator, and timestamp. The store is local and single-process; use a transactional database before running multiple bot instances.

## Anti-link and anti-spam protection

`plugins/anti-abuse.js` registers a message guard that runs before command routing. It detects blocked links, message floods, and repeated duplicate messages. Violating messages are deleted when the bot has permission, then sent through the moderation warning system so the existing warning limit can automatically mute repeat offenders.

Configure it in `config.js`:

```js
antiAbuse: {
  enabled: true,
  deleteLinks: true,
  allowedDomains: ['example.com'],
  maxMessages: 6,
  windowSeconds: 10,
  duplicateLimit: 3,
  duplicateWindowSeconds: 30,
  actionCooldownSeconds: 15,
  exemptAdmins: true,
}
```

There are no extra commands to learn. Add an allowed domain to `allowedDomains` without the protocol, for example `docs.example.com` or `example.com`. The protection is group-only and ignores administrators by default. On Telegram, ensure the bot can delete messages and restrict members. On WhatsApp, anti-link and anti-spam use message deletion plus the soft-mute behavior described in the moderation section.

## Anime welcome and goodbye greetings

`plugins/welcome-goodbye.js` listens for normalized `member.joined` and `member.left` events from both platform adapters. Edit the templates in `config.js` to customize the anime theme:

```js
greetings: {
  enabled: true,
  mentionUser: true,
  welcome: '✦ Welcome, {user}, to {group}! ♣️',
  goodbye: '{user} has left {group}. The squad remembers you. 🌙',
}
```

Available placeholders are `{user}`, `{group}`, `{name}`, and `{theme}`. WhatsApp greetings include a real mention when possible. Telegram greetings use `@username` when the member has one, otherwise they use the member's display name. The bot must be present in the group; Telegram may require administrator access to receive all `chat_member` updates, while WhatsApp uses the group participant event stream.

## Command processing animation

Every valid command now starts a platform-native processing indicator automatically. Telegram receives a repeating `typing` chat action, while WhatsApp receives a `composing` presence update followed by `paused` when the command finishes. The indicator is cleaned up on success, failure, and command exceptions.

Customize or disable it in `config.js`:

```js
processing: {
  enabled: true,
  intervalMs: 3500,
}
```

The interval matters for long-running commands because Telegram and WhatsApp indicators expire automatically. Presence failures are intentionally ignored so a missing permission or temporary API failure cannot break the command itself.

## Owner-only command pack

The framework now includes 30 additional owner-only commands. Every one is an independent file in `commands/owner-*.js` and uses `permission: 'owner'`, so the central router rejects non-owner users before execution.

Examples include:

```text
.owner-help
.owner-info
.owner-stats
.owner-commands
.owner-platforms
.owner-config
.owner-memory
.owner-health
.owner-audit
.owner-auth
.wa-status
.wa-clear confirm
.wa-broadcast Your announcement here
.owner-maintenance
.owner-check
```

The pack is intentionally diagnostic and maintenance-focused. It does not include arbitrary JavaScript execution, credential output, or irreversible mass actions. The owner-only `.wa-status` command reports the live WhatsApp connection, whether local auth files exist, whether a persistent storage flag is configured, and whether external backup is configured. It never claims a session is backed up merely because files exist. `.wa-clear` requires the exact `confirm` argument before deleting the WhatsApp session. `.wa-broadcast` previews by default and only sends after the exact `confirm` form is used; it targets chats observed by WhatsApp during the current runtime, excludes WhatsApp status, throttles sends, and applies a recipient limit. Commands display a short animated progress bar while they run. To add another owner command, copy any `commands/owner-*.js` module, keep `permission: 'owner'`, and give it a unique name.

### Sanitized system logs

When Telegram is enabled, the bot sends operational summaries to `SYSTEM_LOG_CHAT_ID` (default: `@systemlogssf`). Add the bot to that channel as an administrator with permission to post messages. The log bridge reports lifecycle events, command names, and sanitized errors only. It does not send message contents, command arguments, pairing codes, tokens, authentication paths, or stack traces.

Set `ALERT_TELEGRAM_ID` to the owner's numeric Telegram ID, or leave it blank to use `OWNER_TELEGRAM_ID`. The bot sends a direct alert when the service starts or restarts, receives a graceful shutdown signal, fails during startup, or encounters selected Telegram/WhatsApp failures. A forced Render kill such as an out-of-memory termination or infrastructure outage cannot send a final message from inside the process; use Render health checks or an external monitor for those cases.

## Offline stress testing

Run the comprehensive multi-user harness without connecting to WhatsApp or Telegram:

```bash
npm run test:stress
npm run test:stress -- --users 50 --messages 5000 --concurrency 80
npm run test:stress -- --platform telegram --no-guards
```

`tests/stress-test.js` creates fake platform clients and exercises every loaded command once before generating randomized traffic. It also tests owner permission rejection, notes interactions, moderation guards, anti-link and anti-spam behavior, processing indicators, audit events, fake Telegram restrictions, fake WhatsApp presence signals, and concurrent routing.

The script prints JSON containing attempted, handled, blocked, and ignored messages; replies and deletions; bot errors; p50/p95/p99/max latency; throughput; command coverage; and a failure sample. It snapshots `database/audit.json`, `database/moderation.json`, and `database/notes.json` before the run and restores them in a `finally` block, so the stress test does not alter your real local data.

The latest validated run is visualized in [`reports/performance-dashboard.html`](reports/performance-dashboard.html), with its source metrics in [`reports/stress-latest.json`](reports/stress-latest.json). The dashboard is self-contained and can be opened directly in a browser. It includes KPI cards, latency percentile bars, traffic distribution, throughput, configuration, and operational health.

## Deployment targets

The bot now starts a small HTTP server whenever `PORT` or `HEALTH_PORT` is set. `GET /health` returns bot status, version, uptime, enabled platforms, and loaded command count. This lets hosted platforms verify that the process is alive while the bot keeps its normal long-polling adapters.

### Render

The repository includes [`render.yaml`](render.yaml). Create a Blueprint or Web Service from the repository. It uses `npm ci`, `npm start`, and `/health`. Render web services must bind to `0.0.0.0` and the supplied `PORT`; the framework does this automatically. The included Blueprint enables both Telegram and WhatsApp so the owner can run `.wa-pair <country-code-number>` from Telegram. Add `TELEGRAM_BOT_TOKEN`, `OWNER_TELEGRAM_ID`, and `OWNER_NUMBER` as secrets. Render's free/ephemeral filesystem may lose `auth/whatsapp/` after a restart, so you may need to pair again; use persistent storage or a VPS for durable WhatsApp sessions. See the [Render web service documentation](https://render.com/docs/web-services) and [Render health check documentation](https://render.com/docs/health-checks).

### Heroku

The root [`Procfile`](Procfile) declares `web: npm start`, and [`app.json`](app.json) provides deploy-time environment prompts. Deploy with `git push heroku main`, then set secrets with `heroku config:set TELEGRAM_BOT_TOKEN=... OWNER_TELEGRAM_ID=...`. Heroku web processes must bind to `PORT`, which the health server handles. The [Heroku Node.js deployment guide](https://devcenter.heroku.com/articles/deploying-nodejs) covers the CLI flow.

### Hugging Face Spaces

The root [`Dockerfile`](Dockerfile) is ready for a Docker Space and exposes port `7860`. Copy [`README_SPACE.md`](README_SPACE.md) to `README.md` in the Space repository so the Docker SDK metadata declares `app_port: 7860`. Add secrets in Space Settings. Set `STORAGE_DIR=/data` and attach a storage bucket if you need local JSON databases or WhatsApp authentication to survive restarts; otherwise use Telegram-only mode. See the [Hugging Face Docker Spaces documentation](https://huggingface.co/docs/hub/en/spaces-sdks-docker).

### Replit

The [`.replit`](.replit) file runs `npm start` for both development and deployment. Import the repository, add `TELEGRAM_BOT_TOKEN` and `OWNER_TELEGRAM_ID` under Secrets, then deploy. Replit supplies `PORT`, and the health server binds to it. For WhatsApp, use persistent storage or expect to relink after a restart. See [Replit App Configuration](https://docs.replit.com/features/project-setup/configuration).

### VPS

Use a VPS when you need durable WhatsApp sessions and local JSON databases. [`deploy/fallen-bot.service`](deploy/fallen-bot.service) provides a restart-on-failure systemd unit, and [`deploy/VPS.md`](deploy/VPS.md) contains the install steps. Keep `auth/`, `database/`, and `.env` on a private persistent disk. Set `STORAGE_DIR` if you want these runtime files outside the repository.

### Termux

On Android, copy the project into `~/fallen-bot`, then run [`deploy/termux-install.sh`](deploy/termux-install.sh). It installs Node.js, runs `npm ci`, creates `.env`, and requests a Termux wake lock when available. Keep the device powered and connected for an always-on bot; Android may still stop background processes depending on battery settings.

For hosted deployments, configure one platform explicitly with `WA_ENABLED` and `TELEGRAM_ENABLED`. Never commit `.env`, WhatsApp session files, or platform secrets.

## Project map

- `config.js` — central identity and behavior settings.
- `main.js` — startup orchestration.
- `commands/` — one independent file per command.
- `adapters/` — platform-specific WhatsApp and Telegram integration.
- `core/` — command, event, and plugin loading/routing.
- `events/` — custom lifecycle handlers.
- `plugins/` — optional extensions.
- `database/` — reserved for persistent storage.
- `assets/` — startup images and branding assets.
- `auth/` — generated local sessions; never commit it.
- `utils/` — logging, formatting, and stats helpers.

## Updating and debugging

Use `npm run check` for a fast syntax check. Use `npm run dev` during development for Node's watch mode. Keep platform-specific code inside `adapters/` and keep reusable behavior in `commands/`, `core/`, and `utils/`. Before upgrading Baileys, read its migration guide because WhatsApp Web protocol libraries can introduce API changes.

## Responsible use

Do not use the framework for spam, bulk unsolicited messaging, harassment, credential theft, or bypassing platform restrictions. Add rate limits and persistent storage before deploying to a public group or production workload.
