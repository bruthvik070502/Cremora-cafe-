import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { store } from '../data/store.js';
import { signMockWebhookForTest } from '../routes/orderRoutes.js';

function extractCookieMap(res: Response): Record<string, string> {
  const map: Record<string, string> = {};
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const raw of setCookies) {
    const [pair] = raw.split(';');
    if (!pair) continue;
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    map[key] = val;
  }
  return map;
}

function serializeCookies(map: Record<string, string>): string {
  return Object.entries(map)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

describe('Cremora REST API — Menu, Auth Rotation, Orders & Webhook Idempotency', () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    store.resetForTests();
    await store.init();
    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('seeds all 28 customizable cafe items including The Tiramisu Pour with 7 steps', async () => {
    const res = await fetch(`${baseUrl}/api/v1/menu`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { slug: string; steps: unknown[] }[] };
    expect(body.data.length).toBeGreaterThanOrEqual(28);

    const tiramisu = body.data.find((i) => i.slug === 'the-tiramisu-pour');
    expect(tiramisu).toBeDefined();
    expect(tiramisu?.steps).toHaveLength(7);
  });

  it('registers, logs in, rotates refresh token, and revokes family on reuse', async () => {
    const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Connoisseur',
        email: 'connoisseur@cremora.cafe',
        password: 'StrongPassword123!',
      }),
    });
    expect(reg.status).toBe(201);
    const cookies1 = extractCookieMap(reg);
    expect(cookies1.cremora_access).toBeTruthy();
    expect(cookies1.cremora_refresh).toBeTruthy();
    expect(cookies1.cremora_csrf).toBeTruthy();

    // Access /auth/me with access cookie
    const me = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Cookie: serializeCookies(cookies1) },
    });
    expect(me.status).toBe(200);

    // Rotate refresh token
    const refresh1 = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: serializeCookies(cookies1),
        'x-csrf-token': cookies1.cremora_csrf ?? '',
      },
    });
    expect(refresh1.status).toBe(200);
    const cookies2 = { ...cookies1, ...extractCookieMap(refresh1) };
    expect(cookies2.cremora_refresh).not.toBe(cookies1.cremora_refresh);

    // Reusing OLD refresh token triggers reuse detection -> 401 and revokes family
    const replay = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: serializeCookies(cookies1),
        'x-csrf-token': cookies1.cremora_csrf ?? '',
      },
    });
    expect(replay.status).toBe(401);

    // Subsequent attempt with cookies2 must now ALSO fail because whole family was revoked
    const revokedFamilyAttempt = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: serializeCookies(cookies2),
        'x-csrf-token': cookies2.cremora_csrf ?? '',
      },
    });
    expect(revokedFamilyAttempt.status).toBe(401);
  });

  it('creates an order idempotently and enforces payment webhook HMAC & idempotency', async () => {
    const orderPayload = {
      customer: { name: 'Riya Patel', email: 'riya@example.com', phone: '+919900011223' },
      fulfillmentType: 'pickup',
      timeSlot: 'In 15 mins',
      items: [
        {
          menuItemSlug: 'the-tiramisu-pour',
          sizeId: 'regular',
          quantity: 1,
          selections: {
            ice: ['ice-standard'],
            milk: ['milk-oat'],
            pistachio: ['pistachio-sicilian'],
            espresso: ['espresso-double'],
            'tiramisu-cream': ['cream-mascarpone'],
            'cocoa-dust': ['cocoa-dutch'],
            crunch: ['crunch-pistachio'],
          },
        },
      ],
      tipAmount: 2000,
    };

    const idemKey = 'idem-order-key-001';
    const res1 = await fetch(`${baseUrl}/api/v1/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idemKey },
      body: JSON.stringify(orderPayload),
    });
    expect(res1.status).toBe(201);
    const created = (await res1.json()) as {
      data: { id: string; grandTotal: number; paymentIntentId: string; paymentStatus: string };
    };
    expect(created.data.grandTotal).toBe(45000 + 2250 + 2000);
    expect(created.data.paymentStatus).toBe('pending');

    // Replaying same Idempotency-Key returns same order without duplicating
    const res2 = await fetch(`${baseUrl}/api/v1/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idemKey },
      body: JSON.stringify(orderPayload),
    });
    expect(res2.status).toBe(200);
    const replayed = (await res2.json()) as { data: { id: string }; meta: { idempotentReplay: boolean } };
    expect(replayed.data.id).toBe(created.data.id);
    expect(replayed.meta.idempotentReplay).toBe(true);

    // Invalid webhook signature is rejected
    const webhookBody = JSON.stringify({
      id: 'evt_test_001',
      type: 'payment_intent.succeeded',
      data: {
        object: {
          id: created.data.paymentIntentId,
          metadata: { orderId: created.data.id },
        },
      },
    });
    const badSig = await fetch(`${baseUrl}/api/v1/payments/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-cremora-signature': 'tampered' },
      body: webhookBody,
    });
    expect(badSig.status).toBe(400);

    // Valid HMAC webhook transitions order to paid
    const validSig = signMockWebhookForTest(webhookBody);
    const wh1 = await fetch(`${baseUrl}/api/v1/payments/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-cremora-signature': validSig },
      body: webhookBody,
    });
    expect(wh1.status).toBe(200);
    const wh1Body = (await wh1.json()) as { data: { duplicate: boolean } };
    expect(wh1Body.data.duplicate).toBe(false);

    // Duplicate webhook delivery is detected and ignored cleanly
    const wh2 = await fetch(`${baseUrl}/api/v1/payments/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-cremora-signature': validSig },
      body: webhookBody,
    });
    expect(wh2.status).toBe(200);
    const wh2Body = (await wh2.json()) as { data: { duplicate: boolean } };
    expect(wh2Body.data.duplicate).toBe(true);

    // Verify order is now marked paid
    const check = await fetch(`${baseUrl}/api/v1/orders/${created.data.id}`);
    const checkBody = (await check.json()) as { data: { paymentStatus: string } };
    expect(checkBody.data.paymentStatus).toBe('paid');
  });
});
