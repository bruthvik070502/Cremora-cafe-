import crypto from 'node:crypto';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import mongoSanitize from 'express-mongo-sanitize';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { getDatabaseStatus } from './config/db.js';
import { env } from './config/env.js';
import { issueCsrfCookie, verifyCsrf } from './lib/csrf.js';
import { AppError } from './lib/errors.js';
import { logger } from './lib/logger.js';
import { attachOptionalAuth } from './middleware/auth.js';
import { adminRouter } from './routes/adminRoutes.js';
import { authRouter } from './routes/authRoutes.js';
import { communityRouter } from './routes/communityRoutes.js';
import { menuRouter } from './routes/menuRoutes.js';
import { orderRouter } from './routes/orderRoutes.js';

export function createApp(): Express {
  const app = express();

  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        const cleanOrigin = origin.replace(/\/+$/, '');
        const isAllowed =
          allowedOrigins.includes('*') ||
          allowedOrigins.includes(cleanOrigin) ||
          allowedOrigins.some(
            (pattern) =>
              pattern.startsWith('*.') && cleanOrigin.endsWith(pattern.slice(1)),
          );
        if (isAllowed) {
          callback(null, true);
          return;
        }
        callback(new Error(`CORS origin not allowed: ${cleanOrigin}`));
      },
      credentials: true,
    }),
  );

  // RISK: Rate limiter uses default in-memory store; horizontal multi-instance production deployments should switch to Redis.
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: env.NODE_ENV === 'test' ? 5000 : 400,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
    }),
  );

  // Raw body preserved specifically for HMAC signature verification on payment webhooks
  app.use('/api/v1/payments/webhook', express.raw({ type: 'application/json', limit: '512kb' }));

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: false }));
  app.use(cookieParser());
  app.use(mongoSanitize());

  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => {
        const incoming = req.headers['x-request-id'];
        if (typeof incoming === 'string' && incoming.length > 0) {
          return incoming;
        }
        return crypto.randomUUID();
      },
    }),
  );

  app.use(attachOptionalAuth);

  app.get('/api/v1/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      service: 'cremora-api',
      database: getDatabaseStatus(),
      environment: env.NODE_ENV,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/v1/csrf-token', (_req: Request, res: Response) => {
    const token = issueCsrfCookie(res);
    res.status(200).json({ data: { csrfToken: token } });
  });

  app.use('/api/v1', verifyCsrf);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1', menuRouter);
  app.use('/api/v1', orderRouter);
  app.use('/api/v1', communityRouter);
  app.use('/api/v1/admin', adminRouter);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    });
  });

  app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
    const requestId = typeof req.id === 'string' ? req.id : undefined;

    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
        requestId,
      });
      return;
    }

    logger.error({ err, requestId }, 'Unhandled Express error');
    res.status(500).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
      },
      requestId,
    });
  });

  return app;
}
