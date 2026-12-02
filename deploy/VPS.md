# VPS deployment

Use a persistent Ubuntu/Debian VPS for WhatsApp sessions and local JSON databases. Render, Heroku, Replit, and Hugging Face can run the bot, but their local files may be ephemeral unless persistent storage is configured.

```bash
sudo useradd --system --create-home --shell /usr/sbin/nologin fallen
sudo mkdir -p /opt/fallen-bot
sudo chown fallen:fallen /opt/fallen-bot
# Copy the project into /opt/fallen-bot, including package-lock.json.
sudo -u fallen bash -lc 'cd /opt/fallen-bot && npm ci'
sudo cp deploy/fallen-bot.service /etc/systemd/system/fallen-bot.service
sudo nano /opt/fallen-bot/.env
sudo systemctl daemon-reload
sudo systemctl enable --now fallen-bot
sudo journalctl -u fallen-bot -f
```

Set `WA_ENABLED=true` and `TELEGRAM_ENABLED=true` in `.env` when both adapters are required. Keep `auth/`, `database/`, and `.env` private. For a webhook or health endpoint, set `PORT` and allow that port through the firewall; the built-in `/health` endpoint returns JSON.
