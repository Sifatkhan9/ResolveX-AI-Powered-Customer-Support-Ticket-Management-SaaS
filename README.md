<div align="center">

# ResolveX

### AI-Powered Multi-Tenant Customer Support & Ticket Management SaaS

[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js-Express_5-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Prisma_6-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.prisma.io/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-Realtime-010101?style=for-the-badge&logo=socketdotio&logoColor=white)](https://socket.io/)

**Production-grade multi-tenant helpdesk SaaS** engineered with strict tenant isolation, real-time customer–agent messaging, human-in-the-loop AI triage, SQL-backed BI analytics, and subscription quota & billing enforcement.

[Product Preview](#-product-preview) • [Architecture](#-system-architecture) • [Core Features](#-core-features) • [Security](#-security--engineering-highlights) • [API Overview](#-api-overview) • [Quick Start](#-quick-start)

</div>

---

## Product Preview

> **Watch the 20-second ResolveX overview video:** [Play `assets/resolvex-promo.mp4`](./assets/resolvex-promo.mp4) *(concept promo highlighting multi-tenant ticketing, AI triage, real-time collaboration, and analytics)*

<video src="https://raw.githubusercontent.com/Sifatkhan9/ResolveX-AI-Powered-Customer-Support-Ticket-Management-SaaS/main/assets/resolvex-promo.mp4" controls="controls" muted="muted" width="100%">
  Your browser does not support embedded videos. Watch the video directly here: <a href="./assets/resolvex-promo.mp4">assets/resolvex-promo.mp4</a>.
</video>

---

## Why ResolveX?

ResolveX is built to mirror real-world B2B SaaS engineering rather than a basic CRUD demo. Every layer—from database schema design to WebSocket authorization and billing webhooks—follows production security and scalability patterns:

- **17-Model Relational Schema** in PostgreSQL via Prisma 6 with transactional audit trails and idempotency constraints.
- **Strict Multi-Tenant Isolation** enforced on every HTTP route and Socket.IO room via verified `Membership` checks.
- **Human-in-the-Loop AI Triage** for ticket categorization, sentiment/frustration detection, priority recommendations, and editable reply drafts—never auto-sent to customers.
- **Real-Time Communication** powered by authenticated Socket.IO rooms for live conversations, staff-only internal notes, and instant in-app notifications.
- **Role-Scoped BI Analytics** using parameterized PostgreSQL aggregations, Recharts visualizations, and formula-safe CSV exports.
- **SaaS Subscriptions & Billing** with tiered plans (`FREE`, `PRO`, `BUSINESS`), live usage quota enforcement, and HMAC-SHA256 verified idempotent webhooks.

---

## Core Features

### 1. Multi-Tenant Organizations & RBAC
- Multiple isolated organizations per deployment with role-based access control (`ADMIN`, `AGENT`, `CUSTOMER`).
- Secure team onboarding via **SHA-256 hashed, single-use, expiring invitation tokens** with revocation support.
- Organization switching, member management, role promotion, and suspension workflows.

### 2. Complete Ticket Lifecycle & Audit Trail
- End-to-end ticket workflow with validated state transitions (`OPEN` → `IN_PROGRESS` → `WAITING_FOR_CUSTOMER` → `RESOLVED` → `CLOSED`).
- Custom organization-scoped categories, priority levels (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), search, filtering, and pagination.
- Transactional `TicketActivity` audit log recording every creation, status change, priority update, and assignment.

### 3. Agent Management & Workload Balancing
- Dedicated Agent Dashboard and Admin Agents overview with configurable workload thresholds.
- Assignment & reassignment restricted to active organization staff (`AGENT` / `ADMIN`).
- Agent activation/deactivation safeguards with automatic notifications.

### 4. Real-Time Conversations, Internal Notes & Attachments
- Live bidirectional ticket chat using **Socket.IO** authenticated via HTTP-only JWT cookies.
- **Staff-only Internal Notes** isolated in dedicated `ticket:<id>:staff` rooms and stripped from all customer queries.
- Secure file attachments stored with randomized filenames and served exclusively through authorized download endpoints.

### 5. AI-Powered Ticket Intelligence (Human-in-the-Loop)
- Backend-only OpenAI-compatible AI integration (`AbortController` timeouts + dedicated rate limiting).
- **Automated Triage:** Suggests category, priority, sentiment (`POSITIVE` / `NEUTRAL` / `NEGATIVE`), and frustration level (`LOW` / `MEDIUM` / `HIGH`).
- **Safety Controls:** Untrusted customer input is delimited against prompt injection, internal notes are excluded from AI prompts, priority changes require explicit human **Accept / Reject**, and AI reply drafts are always editable before sending.

### 6. Multi-Channel Notification System
- Persisted in-app notifications pushed in real time to private `user:<id>` Socket.IO rooms.
- Per-user `NotificationPreference` controls and optional **SMTP email delivery** via Nodemailer with HTML escaping and graceful fallback.

### 7. Analytics & Business Intelligence Dashboard
- Interactive **Recharts** dashboard with date ranges (`today`, `7d`, `30d`, `90d`, `all`, `custom`) and multi-dimensional filters.
- Tracks total volume, resolution rate, average first response time, average resolution time, status/priority/category breakdowns, and agent performance.
- Role-scoped data visibility (`ADMIN`: full org, `AGENT`: assigned tickets, `CUSTOMER`: own tickets) plus **CSV export** with spreadsheet formula-injection protection.

### 8. SaaS Subscription Plans, Quotas & Billing
- Tiered plans managed centrally in PostgreSQL and `server/src/config/plans.js`:

| Plan | Price | Active Agents | Tickets / Month | AI Analyses / Month |
| :--- | :---: | :---: | :---: | :---: |
| **FREE** | $0 / mo | 2 | 100 | 25 |
| **PRO** | $49 / mo | 10 | 2,000 | 1,000 |
| **BUSINESS** | $149 / mo | 50 | 10,000 | 10,000 |

- Hard backend quota enforcement (`assertCanAddAgent`, `assertCanCreateTicket`) before mutations.
- Live usage progress dashboard, plan comparison, upgrade/downgrade, cancellation, and organization-scoped billing history.
- Provider-agnostic payment layer (`DEV_SIMULATED` mode by default, Stripe-ready via env) with **HMAC-SHA256** webhook signature verification (`crypto.timingSafeEqual`) and idempotent payment recording.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Client["Frontend (React 19 + Vite 8 + Tailwind v4)"]
        UI["Glassmorphism UI & Recharts"]
        API_C["Axios HTTP Client"]
        WS_C["Socket.IO Client"]
    end

    subgraph Server["Backend (Node.js + Express 5)"]
        MW["Auth / CSRF / Rate Limit / Tenant RBAC Middleware"]
        CTRL["Controllers & Validation"]
        SVC["Layered Services & Prisma Transactions"]
        WS_S["Socket.IO Server (Room Auth)"]
    end

    subgraph Data["Data & External Integrations"]
        PG[("PostgreSQL + Prisma 6 (17 Models)")]
        AI["OpenAI-Compatible API (Optional)"]
        SMTP["Nodemailer SMTP (Optional)"]
        PAY["Payment Webhooks (HMAC-SHA256)"]
    end

    UI --> API_C --> MW --> CTRL --> SVC --> PG
    UI --> WS_C <--> WS_S --> PG
    SVC --> AI
    SVC --> SMTP
    PAY --> MW
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4 (custom glassmorphism design system), React Router 7, Axios, Recharts, Lucide Icons, `socket.io-client` |
| **Backend** | Node.js (ESM), Express 5, Socket.IO 4, Multer, Nodemailer, `express-rate-limit`, `cookie-parser`, `cors` |
| **Database & ORM** | PostgreSQL, Prisma 6 ORM (17 models, enums, composite indexes & migrations) |
| **Auth & Security** | JWT (HS256) in `httpOnly` cookies, `bcrypt`, `tokenVersion` revocation, CSRF custom header check, SHA-256 token hashing, HMAC-SHA256 webhooks |

---

## Database Schema Overview

Defined in [`server/prisma/schema.prisma`](./server/prisma/schema.prisma) across **17 relational models**:

- **Identity & Tenancy:** `User`, `Organization`, `Membership`, `Invitation`
- **Ticketing & Messaging:** `TicketCategory`, `Ticket`, `TicketActivity`, `TicketMessage`, `TicketAttachment`
- **AI Intelligence:** `TicketAiAnalysis`, `AiReplyDraft`
- **Notifications:** `Notification`, `NotificationPreference`
- **SaaS Billing & Quotas:** `SubscriptionPlan`, `Subscription`, `Payment`, `UsageRecord`

---

## Security & Engineering Highlights

| Concern | Implementation |
| :--- | :--- |
| **Session & Revocation** | JWT stored in `httpOnly`, `SameSite=lax` (`Secure` in prod) cookie (`resolvex_token`). Incrementing `User.tokenVersion` immediately invalidates active sessions on logout. |
| **CSRF Protection** | All state-changing `/api/*` requests require the `X-Requested-With: XMLHttpRequest` header. |
| **Tenant Isolation** | `requireOrg` validates an `ACTIVE` `Membership` for `(userId, organizationId)` on every request; every Prisma query is scoped to `req.organization.id`. |
| **Invitation Security** | Only `SHA-256(token)` is persisted in `Invitation.tokenHash`, with single-use, expiry, and revocation checks. |
| **AI Prompt Safety** | Untrusted customer text is delimited, internal notes are excluded, and outputs are validated strictly against org categories and enums. |
| **Billing Integrity** | Upgrades always read authoritative prices from PostgreSQL; webhooks verify `X-Webhook-Signature` via `crypto.timingSafeEqual` and enforce idempotency on `Payment.providerReference`. |
| **Export Safety** | Analytics CSV exports sanitize leading `=`, `+`, `-`, `@` characters to prevent spreadsheet formula injection. |

---

## API Overview

| Prefix | Domain | Key Capabilities |
| :--- | :--- | :--- |
| `/api/auth` | Authentication | Register, login, logout (token revocation), current user profile |
| `/api/organizations` | Multi-Tenancy | Create/switch orgs, invite members, accept/revoke invitations, manage roles |
| `/api/tickets` | Ticketing & Chat | CRUD, lifecycle transitions, messages, internal notes, secure file attachments |
| `/api/agents` | Agent Operations | Agent directory, workload metrics, assignment & status management |
| `/api/categories` | Ticket Taxonomy | Organization-scoped ticket category management |
| `/api/ai` | AI Intelligence | Ticket analysis, priority accept/reject decisions, AI reply draft generation |
| `/api/notifications` | Notifications | In-app notification feed, read state, per-user delivery preferences |
| `/api/analytics` | BI & Reporting | Overview KPIs, time series, status/priority/category charts, agent stats, CSV export |
| `/api/subscriptions` | SaaS Billing | Plans, current subscription, live usage quotas, upgrades, cancellations, webhooks |
| `/api/users` | User Profiles | User account settings and preferences |
| `/api/health` | Observability | Service & database health check |

---

## Project Structure

```text
ResolveX/
├── client/                     # React 19 + Vite 8 + Tailwind CSS v4 frontend
│   └── src/
│       ├── components/         # Auth, layout, ticket chat, AI panels & UI primitives
│       ├── context/            # AuthContext & real-time NotificationContext
│       ├── pages/              # 16 route views (Dashboard, Tickets, Analytics, Billing, etc.)
│       ├── services/           # Axios client (CSRF/org headers) & Socket.IO wrapper
│       └── utils/              # Ticket metadata & formatting helpers
├── server/                     # Express 5 + Prisma 6 + Socket.IO backend
│   ├── prisma/                 # schema.prisma & versioned SQL migrations
│   └── src/
│       ├── config/             # Startup env validation, plan limits & workload thresholds
│       ├── controllers/        # HTTP request parsing & response formatting
│       ├── middleware/         # Auth, RBAC, tenant isolation, CSRF & rate limiters
│       ├── routes/             # 11 modular Express route groups
│       └── services/           # Business logic, Prisma transactions, AI, email & billing
├── PROJECT_ARCHITECTURE.md     # Deep-dive architecture & security guarantees
└── PROJECT_PROGRESS.md         # Phase-by-phase build log & verification results
```

---

## Quick Start

### Prerequisites
- **Node.js** 20+
- **PostgreSQL** 15+

### 1. Clone the Repository
```bash
git clone https://github.com/Sifatkhan9/ResolveX-AI-Powered-Customer-Support-Ticket-Management-SaaS.git
cd ResolveX-AI-Powered-Customer-Support-Ticket-Management-SaaS
```

### 2. Configure Environment Variables
```bash
cp server/.env.example server/.env
```
Update `server/.env` with your PostgreSQL connection string and a strong JWT secret (minimum 32 characters):
```env
DATABASE_URL=postgresql://postgres:your_password@localhost:5432/resolvex?schema=public
JWT_SECRET=replace-with-a-random-string-at-least-32-characters-long
```
> **Optional integrations:** `AI_API_KEY` (OpenAI-compatible AI features), `SMTP_*` (email notifications), and `STRIPE_SECRET_KEY` / `PAYMENT_WEBHOOK_SECRET` (billing). ResolveX runs cleanly out of the box without them—billing defaults to safe `DEV_SIMULATED` mode.

### 3. Install Dependencies & Run Migrations
```bash
# Backend setup
cd server
npm install
npx prisma migrate deploy

# Frontend setup
cd ../client
npm install
```

### 4. Start Development Servers
```bash
# Terminal 1 — Backend API (http://localhost:5000)
cd server && npm run dev

# Terminal 2 — Frontend App (http://localhost:5173)
cd client && npm run dev
```

---

## Development Milestones

All **10 core engineering phases** are implemented and verified against live Express + PostgreSQL + Vite production builds:

- [x] **Phase 1:** Project foundation & glassmorphism design system
- [x] **Phase 2:** Cookie-based JWT authentication, revocation & CSRF protection
- [x] **Phase 3:** Multi-tenant organizations, RBAC & hashed invitation system
- [x] **Phase 4:** Complete ticket lifecycle, categories & transactional audit log
- [x] **Phase 5:** Agent management, assignment & workload tracking
- [x] **Phase 6:** Real-time Socket.IO messaging, internal notes & secure attachments
- [x] **Phase 7:** Human-in-the-loop AI triage, sentiment analysis & reply assistant
- [x] **Phase 8:** In-app, real-time & optional SMTP email notifications
- [x] **Phase 9:** Role-scoped SQL analytics, Recharts BI dashboard & CSV export
- [x] **Phase 10:** SaaS subscription plans, usage quota enforcement & webhook billing

For deeper technical details, see [PROJECT_ARCHITECTURE.md](./PROJECT_ARCHITECTURE.md) and [PROJECT_PROGRESS.md](./PROJECT_PROGRESS.md).
