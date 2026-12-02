---
title: FALLEN Bot Framework
emoji: ♣️
colorFrom: purple
colorTo: green
sdk: docker
app_port: 7860
---

# FALLEN Bot Framework

This Space runs the FALLEN bot framework through Docker. Configure `TELEGRAM_BOT_TOKEN`, `OWNER_TELEGRAM_ID`, and other secrets from the Space Settings page.

For persistent data, attach a storage bucket and set `STORAGE_DIR=/data`; otherwise Docker Space filesystem changes are lost when the Space restarts.
