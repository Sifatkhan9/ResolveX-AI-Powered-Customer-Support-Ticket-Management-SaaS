# ResolveX – Project Progress

## Status
- **Phase 1 (Project Foundation):** ✅ Complete
- **Phase 2 (Authentication & Authorization):** ✅ Complete
- **Next Phase:** Phase 3 – Organization Management (multi-tenant workspaces, company admin registration, organization membership & isolation)

## Authentication Strategy
- **HTTP-only Cookie + JWT (HS256):** `POST /api/auth/register` and `POST /api/auth/login` issue a signed JWT stored in an `httpOnly`, `SameSite=lax` (`Secure` in production) cookie named `resolvex_token`.
- **No `localStorage` tokens:** JavaScript cannot read the token cookie (protects against XSS).
- **CSRF protection:** Non-GET `/api/*` requests require the `X-Requested-With: XMLHttpRequest` custom header, which cross-origin sites cannot send without CORS approval.
- **Immediate logout invalidation:** Each `User` has a `tokenVersion` integer in PostgreSQL. Logging out increments `tokenVersion` and clears the cookie, so any stolen or cached JWT is rejected immediately.
- **Database-backed RBAC:** The JWT only stores `sub` (user ID) and `tokenVersion`. `requireAuth` loads `role` and `isActive` fresh from PostgreSQL on every request.

## APIs Implemented
- `POST /api/auth/register` — Public customer registration (rate-limited, forces `role: CUSTOMER`)
- `POST /api/auth/login` — Email/password login (rate-limited, timing-safe bcrypt check)
- `POST /api/auth/logout` — Revokes token via `tokenVersion` increment & clears cookie
- `GET /api/auth/me` — Returns the currently authenticated user (protected)
- `GET /api/users` — Lists users (protected, `ADMIN` role only; organization-scoping added in Phase 3)

## Security Measures
- `bcrypt` password hashing (12 salt rounds, 72-byte max guard, min 8 chars with letter + number)
- `JWT_SECRET` enforced >= 32 characters on startup (`server/src/config/env.js`)
- `express-rate-limit` on `/api/auth/login` (10 failed attempts / 15 min) and `/api/auth/register` (10 / hour)
- `passwordHash` is never selected or returned by any endpoint
- Constant-time dummy bcrypt compare on unknown emails to prevent user enumeration

## Files Changed in Phase 2
- **Database:** `server/prisma/schema.prisma`, `server/prisma/migrations/20261205121549_add_user_model/`
- **Backend:** `server/src/config/env.js`, `server/src/app.js`, `server/src/lib/jwt.js`, `server/src/utils/httpError.js`, `server/src/utils/validators.js`, `server/src/services/auth.service.js`, `server/src/controllers/auth.controller.js`, `server/src/controllers/user.controller.js`, `server/src/routes/auth.routes.js`, `server/src/routes/user.routes.js`, `server/src/middleware/auth.js`, `server/src/middleware/csrf.js`, `server/src/middleware/rateLimiters.js`, `server/src/middleware/errorHandler.js`, `server/.env.example`
- **Frontend:** `client/src/services/api.js`, `client/src/context/AuthContext.jsx`, `client/src/components/auth/ProtectedRoute.jsx`, `client/src/components/auth/AuthShell.jsx`, `client/src/pages/LoginPage.jsx`, `client/src/pages/RegisterPage.jsx`, `client/src/pages/DashboardPage.jsx`, `client/src/components/layout/Navbar.jsx`, `client/src/components/layout/Sidebar.jsx`, `client/src/components/layout/DashboardLayout.jsx`, `client/src/App.jsx`, `client/src/main.jsx`

## Tests Executed & Results
All 12 required scenarios + health/CSRF checks passed against live Express + PostgreSQL + Vite proxy:
1. Customer registration (`201`) + role escalation attempt ignored (`CUSTOMER`) — PASS
2. Duplicate email registration (`409`) — PASS
3. Successful login (`200`, cookie set) — PASS
4. Incorrect password (`401`) — PASS
5. Nonexistent (`401`) & malformed email (`400`) — PASS
6. Protected route `/api/auth/me` without cookie (`401`) — PASS
7. Protected route `/api/auth/me` with valid cookie (`200`) — PASS
8. Tampered & expired JWT (`401`) — PASS
9. Customer accessing `/api/users` (`403`) — PASS
10. Agent accessing `/api/users` (`403`), Admin accessing `/api/users` (`200`, no hashes) — PASS
11. Logout (`200`) + old JWT rejected (`401`) — PASS
12. Session persistence via `/api/auth/me` through Vite proxy (`200`) — PASS
- Frontend production build (`npm run build`): PASS

## Known Limitations
- Password reset (`forgot-password` / `reset-password`) is pending Phase 8 email configuration.
- Company admin registration and organization-scoping for `/api/users` will be implemented in Phase 3 alongside the `Organization` model.
- Local PostgreSQL runs via `.postgres/pgsql/bin/postgres.exe -D .postgres/data -p 5432`.
