import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { Router, type NextFunction, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { store } from '../data/store.js';
import { issueCsrfCookie } from '../lib/csrf.js';
import { badRequest, conflict, unauthorized } from '../lib/errors.js';
import {
  generateRandomToken,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../lib/jwt.js';
import { sendMail } from '../lib/mailer.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import type { UserRecord } from '../types/domain.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 500 : 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});

function sanitizeUser(user: UserRecord) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone ?? '',
    role: user.role,
    defaultAddress: user.defaultAddress ?? '',
    createdAt: user.createdAt,
  };
}

function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  const sameSite: 'none' | 'lax' = env.COOKIE_SECURE ? 'none' : 'lax';
  res.cookie('cremora_access', accessToken, {
    httpOnly: true,
    sameSite,
    secure: env.COOKIE_SECURE,
    path: '/',
    maxAge: 15 * 60 * 1000,
  });
  res.cookie('cremora_refresh', refreshToken, {
    httpOnly: true,
    sameSite,
    secure: env.COOKIE_SECURE,
    path: '/api/v1/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  issueCsrfCookie(res);
}

function clearAuthCookies(res: Response): void {
  const sameSite: 'none' | 'lax' = env.COOKIE_SECURE ? 'none' : 'lax';
  res.clearCookie('cremora_access', { path: '/', sameSite, secure: env.COOKIE_SECURE });
  res.clearCookie('cremora_refresh', { path: '/api/v1/auth', sameSite, secure: env.COOKIE_SECURE });
}

const registerSchema = z.object({
  email: z.string().email().max(180),
  password: z.string().min(8).max(128),
  name: z.string().min(2).max(100),
  phone: z.string().max(30).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const updateProfileSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  phone: z.string().max(30).optional(),
  defaultAddress: z.string().max(300).optional(),
});

const forgotSchema = z.object({
  email: z.string().email(),
});

const resetSchema = z.object({
  token: z.string().min(16),
  password: z.string().min(8).max(128),
});

router.post(
  '/register',
  authLimiter,
  validateBody(registerSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { email, password, name, phone } = req.body as z.infer<typeof registerSchema>;
      const existing = await store.findUserByEmail(email);
      if (existing) {
        throw conflict('EMAIL_IN_USE', 'An account with this email already exists');
      }

      const passwordHash = await bcrypt.hash(password, 12);
      const family = crypto.randomUUID();
      const jti = crypto.randomUUID();

      const user = await store.createUser({
        email: email.toLowerCase().trim(),
        name: name.trim(),
        phone: phone?.trim(),
        passwordHash,
        role: 'customer',
        refreshTokens: [],
      });

      const refreshToken = signRefreshToken({ sub: user.id, family, jti });
      const accessToken = signAccessToken({
        sub: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
      });

      await store.updateUser(user.id, {
        refreshTokens: [
          {
            tokenHash: hashToken(refreshToken),
            family,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
        ],
      });

      setAuthCookies(res, accessToken, refreshToken);
      res.status(201).json({ data: { user: sanitizeUser(user) } });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/login',
  authLimiter,
  validateBody(loginSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { email, password } = req.body as z.infer<typeof loginSchema>;
      const user = await store.findUserByEmail(email);
      if (!user) {
        throw unauthorized('Invalid email or password');
      }

      const ok = await bcrypt.compare(password, user.passwordHash);
      if (!ok) {
        throw unauthorized('Invalid email or password');
      }

      const family = crypto.randomUUID();
      const jti = crypto.randomUUID();
      const refreshToken = signRefreshToken({ sub: user.id, family, jti });
      const accessToken = signAccessToken({
        sub: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
      });

      const activeTokens = user.refreshTokens
        .filter((t) => !t.revokedAt && t.expiresAt.getTime() > Date.now())
        .slice(-4);

      activeTokens.push({
        tokenHash: hashToken(refreshToken),
        family,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });

      await store.updateUser(user.id, { refreshTokens: activeTokens });
      setAuthCookies(res, accessToken, refreshToken);
      res.status(200).json({ data: { user: sanitizeUser(user) } });
    } catch (err) {
      next(err);
    }
  },
);

router.post('/refresh', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const rawRefresh = req.cookies?.cremora_refresh as string | undefined;
    if (!rawRefresh) {
      throw unauthorized('Missing refresh token');
    }

    let payload;
    try {
      payload = verifyRefreshToken(rawRefresh);
    } catch {
      clearAuthCookies(res);
      throw unauthorized('Invalid or expired refresh token');
    }

    const user = await store.findUserById(payload.sub);
    if (!user) {
      clearAuthCookies(res);
      throw unauthorized('User not found');
    }

    const incomingHash = hashToken(rawRefresh);
    const matching = user.refreshTokens.find((t) => t.tokenHash === incomingHash);

    // Refresh token reuse detection: revoke entire token family immediately
    if (!matching || matching.revokedAt) {
      const revoked = user.refreshTokens.map((t) =>
        t.family === payload.family ? { ...t, revokedAt: new Date() } : t,
      );
      await store.updateUser(user.id, { refreshTokens: revoked });
      clearAuthCookies(res);
      throw unauthorized('Refresh token reuse detected — session revoked');
    }

    const nextRefresh = signRefreshToken({
      sub: user.id,
      family: payload.family,
      jti: crypto.randomUUID(),
    });
    const nextAccess = signAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    });

    const updatedTokens = user.refreshTokens.map((t) =>
      t.tokenHash === incomingHash ? { ...t, revokedAt: new Date() } : t,
    );
    updatedTokens.push({
      tokenHash: hashToken(nextRefresh),
      family: payload.family,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    await store.updateUser(user.id, { refreshTokens: updatedTokens });
    setAuthCookies(res, nextAccess, nextRefresh);
    res.status(200).json({ data: { user: sanitizeUser(user) } });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const rawRefresh = req.cookies?.cremora_refresh as string | undefined;
    if (rawRefresh) {
      try {
        const payload = verifyRefreshToken(rawRefresh);
        const user = await store.findUserById(payload.sub);
        if (user) {
          const updated = user.refreshTokens.map((t) =>
            t.family === payload.family ? { ...t, revokedAt: new Date() } : t,
          );
          await store.updateUser(user.id, { refreshTokens: updated });
        }
      } catch {
        // Already invalid/expired
      }
    }
    clearAuthCookies(res);
    res.status(200).json({ data: { ok: true } });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const user = await store.findUserById(req.user!.sub);
    if (!user) {
      throw unauthorized('User no longer exists');
    }
    res.status(200).json({ data: { user: sanitizeUser(user) } });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/me',
  requireAuth,
  validateBody(updateProfileSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const patch = req.body as z.infer<typeof updateProfileSchema>;
      const updated = await store.updateUser(req.user!.sub, patch);
      if (!updated) {
        throw unauthorized('User not found');
      }
      res.status(200).json({ data: { user: sanitizeUser(updated) } });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/forgot-password',
  authLimiter,
  validateBody(forgotSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { email } = req.body as z.infer<typeof forgotSchema>;
      const user = await store.findUserByEmail(email);
      let devResetToken: string | undefined;

      if (user) {
        const rawToken = generateRandomToken(24);
        await store.updateUser(user.id, {
          passwordResetTokenHash: hashToken(rawToken),
          passwordResetExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
        });
        await sendMail({
          to: user.email,
          subject: 'Reset your Cremora password',
          text: `Use this token within 15 minutes to reset your Cremora password: ${rawToken}`,
          html: `<p>Use this token within 15 minutes to reset your Cremora password:</p><pre>${rawToken}</pre>`,
        });
        if (env.NODE_ENV !== 'production') {
          devResetToken = rawToken;
        }
      }

      // Always return 200 to prevent account enumeration
      res.status(200).json({
        data: {
          message: 'If an account matches that email, a reset link has been sent.',
          ...(devResetToken ? { devResetToken } : {}),
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/reset-password',
  authLimiter,
  validateBody(resetSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { token, password } = req.body as z.infer<typeof resetSchema>;
      const user = await store.findUserByResetHash(hashToken(token));
      if (!user) {
        throw badRequest('INVALID_RESET_TOKEN', 'Reset token is invalid or has expired');
      }

      const passwordHash = await bcrypt.hash(password, 12);
      await store.updateUser(user.id, {
        passwordHash,
        passwordResetTokenHash: undefined,
        passwordResetExpiresAt: undefined,
        refreshTokens: [],
      });

      clearAuthCookies(res);
      res.status(200).json({ data: { message: 'Password updated successfully' } });
    } catch (err) {
      next(err);
    }
  },
);

export const authRouter = router;
