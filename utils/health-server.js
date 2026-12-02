import http from 'node:http';
import config from '../config.js';

export function startHealthServer(app) {
  const port = Number(process.env.PORT || process.env.HEALTH_PORT || 0);
  if (!port) return null;
  const host = process.env.HOST || '0.0.0.0';
  const server = http.createServer((request, response) => {
    if (request.url === '/health' || request.url === '/') {
      const body = JSON.stringify({
        status: app.state?.status || 'starting',
        bot: config.bot.name,
        version: config.bot.version,
        uptimeSeconds: Math.floor(process.uptime()),
        platforms: config.platforms,
        commands: app.commands.length,
      });
      response.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      response.end(body);
      return;
    }
    response.writeHead(404, { 'content-type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify({ error: 'Not found' }));
  });
  server.listen(port, host, () => app.logger.info({ host, port }, 'Health server listening'));
  return server;
}
