import http from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { store } from './data/store.js';
import { logger } from './lib/logger.js';
import { registerSocketServer } from './sockets/hub.js';

async function bootstrap(): Promise<void> {
  await connectDatabase();
  await store.init();

  const app = createApp();
  const server = http.createServer(app);

  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const io = new SocketIOServer(server, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });

  registerSocketServer(io);

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'Cremora server listening');
  });

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'Graceful shutdown started');
    io.close(() => {
      server.close(async () => {
        await disconnectDatabase();
        logger.info('HTTP server and database closed');
        process.exit(0);
      });
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Server failed to bootstrap');
  process.exit(1);
});
