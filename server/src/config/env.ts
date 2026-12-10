import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  MONGODB_URI: z.string().default('mongodb://localhost:27017/cremora'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  JWT_ACCESS_SECRET: z.string().min(16).default('cremora_dev_access_secret_change_in_prod_2026'),
  JWT_REFRESH_SECRET: z.string().min(16).default('cremora_dev_refresh_secret_change_in_prod_2026'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('7d'),
  COOKIE_SECURE: z
    .string()
    .default('false')
    .transform((v) => v === 'true'),
  PAYMENT_PROVIDER: z.enum(['stripe', 'mock']).default('mock'),
  STRIPE_SECRET_KEY: z.string().default('sk_test_cremora_placeholder'),
  STRIPE_WEBHOOK_SECRET: z.string().default('whsec_cremora_dev_secret'),
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  MAIL_FROM: z.string().default('Cremora Roastery <hello@cremora.cafe>'),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): EnvConfig {
  return envSchema.parse(source);
}

export const env = loadEnv();
