# ResolveX – Project Progress

## Status
- **Phase 1 (Project Foundation):** ✅ Complete
- **Phase 2 (Authentication & Authorization):** ✅ Complete
- **Phase 3 (Organization Management & Multi-Tenant Architecture):** ✅ Complete
- **Next Phase:** Phase 4 – Ticket Management

## Database Changes (Phase 3)
- Added `Organization`, `Membership`, `Invitation` models, plus `MembershipStatus` (`ACTIVE`, `SUSPENDED`) and `InvitationStatus` (`PENDING`, `ACCEPTED`, `REVOKED`) enums in `server/prisma/schema.prisma`.
- Enforced `@@unique([userId, organizationId])` on `Membership` and unique `slug` on `Organization`, with indexes on `(organizationId, role, status)` and `(userId, status)`.
- Applied migration `20261205122000_add_organizations_memberships`.

## API Endpoints (Phase 3)
- `POST /api/organizations` — Create organization + `ADMIN` membership in a transaction; sets `resolvex_org` cookie
- `GET /api/organizations` — List organizations where the current user has an `ACTIVE` membership
- `POST /api/organizations/switch` — Switch active workspace after verifying membership
- `POST /api/organizations/invitations/accept` — Accept a pending invitation token and join as the invited role
- `GET /api/organizations/current` — View current organization & membership
- `PUT /api/organizations/current` — Update current organization profile (`ADMIN` only)
- `GET /api/organizations/current/members` — List current organization members (`ADMIN`, `AGENT`)
- `PATCH /api/organizations/current/members/:memberId` — Update member role/status (`ADMIN` only, last active admin protected)
- `DELETE /api/organizations/current/members/:memberId` — Remove member (`ADMIN` only, last active admin protected)
- `GET /api/organizations/current/invitations` — List invitations (`ADMIN` only)
- `POST /api/organizations/current/invitations` — Create invitation token (`ADMIN` only; returns shareable link)
- `DELETE /api/organizations/current/invitations/:invitationId` — Revoke pending invitation (`ADMIN` only)

## Authorization & Data Isolation Rules
- `requireOrg` resolves the active organization from `X-Organization-Id` or `resolvex_org` cookie (or the user's first active membership) and **always** verifies an `ACTIVE` `Membership` row in PostgreSQL.
- `requireOrgRole(...roles)` checks `req.membership.role` from PostgreSQL, never trusting client-supplied roles or organization IDs.
- All member, invitation, and organization updates scope queries by `req.organization.id`, preventing IDOR across organizations.

## Tests Executed & Results
All 12 Phase 3 multi-tenant security tests + all 12 Phase 2 auth tests + frontend production build passed:
1. Create organization + `ADMIN` membership (`201`) — PASS
2. Duplicate slug rejected (`409`) — PASS
3. View current organization (`200`) — PASS
4. Update organization settings (`200`) — PASS
5. List organization members without `passwordHash` (`200`) — PASS
6. Invite agent (`201`) & agent accepts invitation (`200`) — PASS
7. Agent blocked from changing memberships (`403`) — PASS
8. Agent blocked from updating organization settings (`403`) — PASS
9. Cross-organization header/switch spoofing blocked (`403`) — PASS
10. IDOR on another organization's `memberId` blocked (`404`) — PASS
11. Agent blocked from admin-only invitation endpoints (`403`) — PASS
12. Last active admin protected from demotion/suspension/removal (`400`) — PASS
- Frontend `npm run build`: PASS

## Known Limitations
- Email delivery for invitations is not configured yet (Phase 8); admins copy and share the generated invite link/token directly.
- Company logo uses a validated `logoUrl` (`http://` / `https://`); local file uploads arrive in Phase 6.
