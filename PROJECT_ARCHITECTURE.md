# ResolveX – Architecture Overview

## High-Level Stack
- **Frontend (`client/`):** React (JS), Vite, Tailwind CSS v4 (glassmorphism design tokens in `src/index.css`), React Router, Axios, Lucide icons, `socket.io-client`, `recharts`.
- **Backend (`server/`):** Node.js, Express 5, PostgreSQL, Prisma 6 ORM, bcrypt, JWT (HS256), `cookie-parser`, `express-rate-limit`, `socket.io`, `multer`, `nodemailer`.

## Layered Backend Structure
- `src/routes/` — Express routers + auth/org/role middleware wiring
- `src/controllers/` — HTTP parsing, input validation calls, response formatting
- `src/services/` — Business logic, Prisma transactions, organization-scoped queries
- `src/middleware/` — `requireAuth`, `requireRole`, `requireOrg`, `requireOrgRole`, `requireCsrfHeader`, `rateLimiters`, `errorHandler`
- `src/config/` — `env.js` (startup validation) and `workload.js` (configurable agent workload thresholds)

## Core Security & Multi-Tenant Guarantees
1. **Authentication:** JWT stored in an `httpOnly`, `SameSite=lax` (`Secure` in production) cookie (`resolvex_token`). `tokenVersion` on `User` enables immediate server-side revocation on logout.
2. **CSRF Protection:** State-changing `/api/*` requests require `X-Requested-With: XMLHttpRequest`.
3. **Multi-Tenant Isolation:** `requireOrg` verifies an `ACTIVE` `Membership` row for `(req.user.id, organizationId)` on every org-scoped request. Every database query filters by `req.organization.id`.
4. **Hashed Invitation Tokens:** Invitations store only `SHA-256(token)` in `Invitation.tokenHash`, with expiry, single-use (`acceptedAt`), and revocation (`revokedAt`) enforcement.
5. **Ticket Lifecycle & Assignment:** Status transitions are validated against `ALLOWED_STATUS_TRANSITIONS`; only active org `AGENT`/`ADMIN` members can be assigned; all key mutations record `TicketActivity` inside Prisma transactions.
6. **Real-Time Messaging & Attachments:** Socket.IO authenticates via the same HTTP-only JWT cookie and authorizes `ticket:join` against PostgreSQL. Internal notes broadcast only to `ticket:<id>:staff` and are filtered out of customer queries. Uploaded files use randomized names in `server/uploads/` and are served only through authorized download endpoints.
7. **AI Triage & Human Approval:** OpenAI-compatible requests run solely in backend services (`src/services/ai/`) with `AbortController` timeouts and rate limiting. Untrusted customer text is delimited against prompt injection, internal notes are excluded from AI prompts, structured JSON outputs are validated against org categories/enums, priority changes require explicit human Accept/Reject, and reply suggestions are editable drafts never sent automatically.
8. **Notifications & Email:** Notifications persist in PostgreSQL first, then emit `notification:new` to the authenticated user's private `user:<id>` Socket.IO room (clients cannot subscribe to other users' rooms). Optional SMTP emails via Nodemailer respect user preferences, escape HTML, exclude internal notes, and fail safely without blocking core workflows.
9. **Analytics & Reporting:** Aggregations run directly in PostgreSQL (`prisma.ticket.groupBy` and parameterized `$queryRaw`) scoped by verified `organizationId` and role (`ADMIN` = full org, `AGENT` = own assigned tickets, `CUSTOMER` = own submitted tickets). CSV export escapes spreadsheet formula prefixes.
10. **Subscriptions, Quotas & Billing:** Plan limits live centrally in `src/config/plans.js` and `SubscriptionPlan`. Backend services enforce `assertCanAddAgent` and `assertCanCreateTicket` before mutating records. Payment processing is provider-independent (`DEV_SIMULATED` in dev, Stripe-ready via env), and `/api/subscriptions/webhook` verifies `HMAC-SHA256` signatures with `crypto.timingSafeEqual` and enforces idempotency via unique `Payment.providerReference`.
