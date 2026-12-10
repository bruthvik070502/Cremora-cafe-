import pino from 'pino';
import { env } from '../config/env.js';

export const logger = pino({
  name: 'cremora-server',
  level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
});
