import crypto from 'node:crypto';
import Stripe from 'stripe';
import { env } from '../../config/env.js';
import { badRequest } from '../errors.js';

export interface PaymentIntentResult {
  provider: string;
  intentId: string;
  clientSecret: string;
  amount: number;
  currency: string;
  mode: 'test';
}

export interface VerifiedWebhookPayload {
  provider: string;
  eventId: string;
  eventType: 'payment_intent.succeeded' | 'payment_intent.payment_failed' | 'other';
  paymentIntentId: string;
  orderId?: string;
}

export interface PaymentProvider {
  readonly name: string;
  createPaymentIntent(params: {
    orderId: string;
    amount: number;
    currency: string;
    metadata?: Record<string, string>;
  }): Promise<PaymentIntentResult>;
  verifyWebhook(rawBody: Buffer, signatureHeader: string): VerifiedWebhookPayload;
}

export class MockPaymentProvider implements PaymentProvider {
  public readonly name = 'mock';
  private readonly secret: string;

  constructor(secret = env.STRIPE_WEBHOOK_SECRET) {
    this.secret = secret;
  }

  async createPaymentIntent(params: {
    orderId: string;
    amount: number;
    currency: string;
  }): Promise<PaymentIntentResult> {
    const intentId = `pi_test_${crypto.randomBytes(8).toString('hex')}`;
    const clientSecret = `${intentId}_secret_${crypto.randomBytes(10).toString('hex')}`;
    return {
      provider: this.name,
      intentId,
      clientSecret,
      amount: params.amount,
      currency: params.currency.toLowerCase(),
      mode: 'test',
    };
  }

  signTestPayload(rawBody: string): string {
    return crypto.createHmac('sha256', this.secret).update(rawBody).digest('hex');
  }

  verifyWebhook(rawBody: Buffer, signatureHeader: string): VerifiedWebhookPayload {
    const expected = crypto.createHmac('sha256', this.secret).update(rawBody).digest('hex');
    const providedBuf = Buffer.from(signatureHeader);
    const expectedBuf = Buffer.from(expected);

    if (
      providedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      throw badRequest('INVALID_WEBHOOK_SIGNATURE', 'Webhook signature verification failed');
    }

    const parsed = JSON.parse(rawBody.toString('utf8')) as {
      id?: string;
      type?: string;
      data?: { object?: { id?: string; metadata?: { orderId?: string } } };
    };

    if (!parsed.id || !parsed.type || !parsed.data?.object?.id) {
      throw badRequest('INVALID_WEBHOOK_PAYLOAD', 'Malformed webhook payload');
    }

    const eventType =
      parsed.type === 'payment_intent.succeeded' || parsed.type === 'payment_intent.payment_failed'
        ? parsed.type
        : 'other';

    return {
      provider: this.name,
      eventId: parsed.id,
      eventType,
      paymentIntentId: parsed.data.object.id,
      orderId: parsed.data.object.metadata?.orderId,
    };
  }
}

export class StripeTestPaymentProvider implements PaymentProvider {
  public readonly name = 'stripe';
  private readonly stripe: Stripe;

  constructor() {
    this.stripe = new Stripe(env.STRIPE_SECRET_KEY);
  }

  async createPaymentIntent(params: {
    orderId: string;
    amount: number;
    currency: string;
    metadata?: Record<string, string>;
  }): Promise<PaymentIntentResult> {
    const intent = await this.stripe.paymentIntents.create({
      amount: params.amount,
      currency: params.currency.toLowerCase(),
      metadata: { orderId: params.orderId, ...(params.metadata ?? {}) },
      automatic_payment_methods: { enabled: true },
    });
    return {
      provider: this.name,
      intentId: intent.id,
      clientSecret: intent.client_secret ?? '',
      amount: intent.amount,
      currency: intent.currency,
      mode: 'test',
    };
  }

  verifyWebhook(rawBody: Buffer, signatureHeader: string): VerifiedWebhookPayload {
    const event = this.stripe.webhooks.constructEvent(
      rawBody,
      signatureHeader,
      env.STRIPE_WEBHOOK_SECRET,
    );
    const obj = event.data.object as { id?: string; metadata?: { orderId?: string } };
    const eventType =
      event.type === 'payment_intent.succeeded' || event.type === 'payment_intent.payment_failed'
        ? event.type
        : 'other';

    return {
      provider: this.name,
      eventId: event.id,
      eventType,
      paymentIntentId: obj.id ?? '',
      orderId: obj.metadata?.orderId,
    };
  }
}

export function createPaymentProvider(): PaymentProvider {
  if (
    env.PAYMENT_PROVIDER === 'stripe' &&
    env.STRIPE_SECRET_KEY.startsWith('sk_test_') &&
    !env.STRIPE_SECRET_KEY.includes('placeholder')
  ) {
    return new StripeTestPaymentProvider();
  }
  return new MockPaymentProvider();
}
