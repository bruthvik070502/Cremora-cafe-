import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { forbidden } from './errors.js';

export const CSRF_COOKIE_NAME = 'cremora_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';

export function issueCsrfCookie(res: Response): string {
  const token = crypto.randomBytes(24).toString('hex');
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    sameSite: env.COOKIE_SECURE ? 'none' : 'lax',
    secure: env.COOKIE_SECURE,
    path: '/',
    maxAge: 24 * 60 * 60 * 1000,
  });
  return token;
}

export function verifyCsrf(req: Request, _res: Response, next: NextFunction): void {
  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
  if (safeMethods.has(req.method)) {
    next();
    return;
  }

  // Webhook uses cryptographic HMAC signature instead of browser CSRF cookies
  if (req.path.startsWith('/payments/webhook')) {
    next();
    return;
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
  const headerToken = req.header(CSRF_HEADER_NAME);

  // Allow non-cookie clients or first-time bootstrap if no auth cookie is set yet
  const hasAuthCookie = Boolean(req.cookies?.cremora_access || req.cookies?.cremora_refresh);
  if (!hasAuthCookie && !cookieToken) {
    next();
    return;
  }

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    next(forbidden('Invalid or missing CSRF token'));
    return;
  }

  next();
}
