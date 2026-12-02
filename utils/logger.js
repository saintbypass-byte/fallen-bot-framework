import pino from 'pino';
import config from '../config.js';

export const logger = pino({
  level: config.runtime.logLevel,
  base: { service: config.bot.name },
  timestamp: pino.stdTimeFunctions.isoTime,
});
