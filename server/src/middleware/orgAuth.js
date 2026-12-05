import prisma from "../lib/prisma.js";
import HttpError from "../utils/httpError.js";

export const ORG_COOKIE_NAME = "resolvex_org";

/*
  requireOrg: resolves the user's current organization and verifies active membership.
  Never trusts an organizationId from the client without checking the Membership table.
*/
export async function requireOrg(req, res, next) {
  const requestedOrgId = req.get("X-Organization-Id") || req.cookies?.[ORG_COOKIE_NAME];

  let membership;

  if (requestedOrgId) {
    membership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: req.user.id,
          organizationId: requestedOrgId,
        },
      },
      include: { organization: true },
    });

    if (!membership || membership.status !== "ACTIVE") {
      throw new HttpError(403, "You do not have access to this organization");
    }
  } else {
    membership = await prisma.membership.findFirst({
      where: { userId: req.user.id, status: "ACTIVE" },
      include: { organization: true },
      orderBy: { createdAt: "asc" },
    });

    if (!membership) {
      throw new HttpError(404, "No active organization found. Create or join one first.");
    }
  }

  req.organization = membership.organization;
  req.membership = {
    id: membership.id,
    role: membership.role,
    status: membership.status,
    organizationId: membership.organizationId,
    createdAt: membership.createdAt,
  };

  next();
}

/*
  requireOrgRole: checks the user's role within the current organization (req.membership.role).
  Must be used after requireAuth and requireOrg.
*/
export function requireOrgRole(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.membership?.role)) {
      throw new HttpError(403, "You do not have permission in this organization");
    }
    next();
  };
}
