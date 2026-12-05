# ResolveX – AI-Powered Customer Support & Ticket Management SaaS

Multi-tenant SaaS helpdesk built with React (Vite + Tailwind CSS v4 glassmorphism UI), Express 5, PostgreSQL, Prisma 6, Socket.IO, and optional OpenAI-compatible AI & SMTP integrations.

## Quick Start
1. Copy `server/.env.example` to `server/.env` and configure `DATABASE_URL` and `JWT_SECRET` (at least 32 characters). Optional: `AI_API_KEY` and `SMTP_*`.
2. Install dependencies and run migrations:
   ```bash
   cd server && npm install && npx prisma migrate deploy
   cd ../client && npm install
   ```
3. Run both servers:
   ```bash
   cd server && npm run dev   # http://localhost:5000
   cd client && npm run dev   # http://localhost:5173
   ```

## Analytics API & Metric Definitions
All `/api/analytics/*` endpoints enforce authentication and organization membership isolation.

- **Query parameters:** `range` (`today`, `7d`, `30d`, `90d`, `all`, `custom`), `from` / `to` (when `range=custom`), `status`, `priority`, `categoryId`, `assignedAgentId` (`ADMIN` only).
- **Endpoints:** `GET /api/analytics/overview`, `/tickets-over-time`, `/tickets-by-status`, `/tickets-by-priority`, `/tickets-by-category`, `/agent-performance` (staff), `/resolution-times` (staff), `/export` (staff CSV).
- **Metric definitions:**
  - *Resolution Rate:* `(RESOLVED + CLOSED) / total * 100`.
  - *Avg First Response Time:* Average minutes from `Ticket.createdAt` to the earliest public (`isInternal = false`) non-customer reply.
  - *Avg Resolution Time:* Average minutes from `Ticket.createdAt` to `Ticket.resolvedAt` across resolved tickets only.

## Subscription Plans & Billing API
- **Plans (`server/src/config/plans.js`):** `FREE` (2 agents, 100 tickets/mo), `PRO` ($49/mo, 10 agents, 2,000 tickets/mo), `BUSINESS` ($149/mo, 50 agents, 10,000 tickets/mo).
- **Endpoints:** `GET /api/subscriptions/plans`, `/current`, `/usage`, `/history` (`ADMIN`), `POST /api/subscriptions/upgrade` (`ADMIN`), `/cancel` (`ADMIN`), and `/webhook` (HMAC-SHA256 signed via `X-Webhook-Signature` using `PAYMENT_WEBHOOK_SECRET`).
- **Dev mode:** When `PAYMENT_PROVIDER=dev` (default), paid upgrades record `isSimulated: true` without charging real cards.

See [PROJECT_PROGRESS.md](./PROJECT_PROGRESS.md) and [PROJECT_ARCHITECTURE.md](./PROJECT_ARCHITECTURE.md) for full phase history and security design.
