# 06 — Production Deployment & Security Guide

## 1. Recommended Topology

- **Client (`/client`)**: Vercel (Next.js 14 App Router, edge CDN, automatic image & font optimization)
- **Server (`/server`)**: Render or Railway (Node 22 persistent container — required for Socket.IO WebSockets)
- **Database**: MongoDB Atlas (M0/M10 cluster with TLS + IP allowlist)
- **Payments**: Stripe (or Razorpay adapter implementing `PaymentProvider`) in test or live mode

---

## 2. MongoDB Atlas Setup
1. Create a cluster in MongoDB Atlas and create a least-privilege database user (`readWrite` on `cremora`).
2. Copy the SRV connection string into `MONGODB_URI`.
3. Run the idempotent 20-item seed script once against your database:
   ```bash
   npx tsx server/src/seed/seed.ts
   ```

---

## 3. Server Deployment (Render / Railway)
1. Set Root Directory to repository root (or build using `server/Dockerfile`).
2. Build Command: `npm install --workspace=server && npm run build --workspace=server`
3. Start Command: `npm run start --workspace=server`
4. Configure Environment Variables:
   - `NODE_ENV=production`
   - `PORT=4000`
   - `CORS_ORIGIN=https://cremora.yourdomain.com`
   - `MONGODB_URI=mongodb+srv://...`
   - `JWT_ACCESS_SECRET` (>= 32 random bytes)
   - `JWT_REFRESH_SECRET` (>= 32 random bytes)
   - `COOKIE_SECURE=true`
   - `PAYMENT_PROVIDER=stripe`
   - `STRIPE_SECRET_KEY=sk_test_...` (or live key)
   - `STRIPE_WEBHOOK_SECRET=whsec_...`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`
5. Register your Stripe webhook endpoint at `https://api.yourdomain.com/api/v1/payments/webhook` subscribed to `payment_intent.succeeded` and `payment_intent.payment_failed`.

---

## 4. Client Deployment (Vercel)
1. Import the monorepo into Vercel and set **Root Directory** to `client`.
2. Configure Environment Variables:
   - `NEXT_PUBLIC_API_URL=https://api.yourdomain.com`
   - `NEXT_PUBLIC_SOCKET_URL=https://api.yourdomain.com`
   - `NEXT_PUBLIC_SITE_URL=https://cremora.yourdomain.com`
3. Deploy — Vercel automatically builds and serves `/robots.txt`, `/sitemap.xml`, and all App Router routes.

---

## 5. Production Hardening Checklist
- [ ] Upgrade `next` & `eslint-config-next` to the latest patched `14.2.x` release (`npm audit` clean).
- [ ] Replace default in-memory `express-rate-limit` store with Redis (`rate-limit-redis`) when scaling beyond 1 server instance.
- [ ] Verify staff JWT cookie inside Socket.IO `staff:join` handshake handler before joining `staff:orders`.
- [ ] Route `/api/v1/admin/uploads` to S3 / Cloudflare R2 / Cloudinary instead of inline data URLs.
- [ ] Change all demo account passwords (`admin@cremora.cafe`, `barista@cremora.cafe`) before public launch.
