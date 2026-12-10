import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from './logger.js';

interface SendMailOptions {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export async function sendMail(options: SendMailOptions): Promise<{ previewId: string }> {
  if (!env.SMTP_HOST || env.NODE_ENV === 'test') {
    const previewId = `dev-mail-${Date.now()}`;
    logger.info({ to: options.to, subject: options.subject, previewId }, 'Mail logged (dev transport)');
    return { previewId };
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER
      ? {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
        }
      : undefined,
  });

  const info = await transporter.sendMail({
    from: env.MAIL_FROM,
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
  });

  return { previewId: info.messageId };
}
