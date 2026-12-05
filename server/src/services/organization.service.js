import crypto from "node:crypto";
import env from "../config/env.js";
import prisma from "../lib/prisma.js";
import HttpError from "../utils/httpError.js";
import { sendInvitationEmail } from "./email.service.js";
import { notifyOrganizationAdmins } from "./notification.service.js";
import { ensureDefaultPlans, assertCanAddAgent } from "./subscription.service.js";
import { DEFAULT_PLAN_CODE } from "../config/plans.js";

const INVITATION_TTL_DAYS = 7;

const safeUserSelect = {
  id: true,
  name: true,
  email: true,
};

const safeInvitationSelect = {
  id: true,
  organizationId: true,
  email: true,
  role: true,
  status: true,
  expiresAt: true,
  acceptedAt: true,
  revokedAt: true,
  createdAt: true,
  updatedAt: true,
  invitedBy: { select: safeUserSelect },
};

function hashInvitationToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export async function createOrganizationWithAdmin(userId, data) {
  const existing = await prisma.organization.findUnique({ where: { slug: data.slug } });
  if (existing) {
    throw new HttpError(409, "An organization with this slug already exists", {
      slug: "This slug is already taken",
    });
  }

  await ensureDefaultPlans();
  const freePlan = await prisma.subscriptionPlan.findUnique({ where: { code: DEFAULT_PLAN_CODE } });

  return prisma.$transaction(async (tx) => {
    const organization = await tx.organization.create({ data });
    const membership = await tx.membership.create({
      data: {
        userId,
        organizationId: organization.id,
        role: "ADMIN",
        status: "ACTIVE",
      },
    });
    if (freePlan) {
      await tx.subscription.create({
        data: {
          organizationId: organization.id,
          planId: freePlan.id,
          status: "ACTIVE",
          startDate: new Date(),
        },
      });
    }
    return { organization, membership };
  });
}

export async function listUserOrganizations(userId) {
  const memberships = await prisma.membership.findMany({
    where: { userId, status: "ACTIVE" },
    include: { organization: true },
    orderBy: { createdAt: "asc" },
  });

  return memberships.map((m) => ({
    ...m.organization,
    membershipId: m.id,
    role: m.role,
    status: m.status,
  }));
}

export async function verifyUserOrgMembership(userId, organizationId) {
  const membership = await prisma.membership.findUnique({
    where: { userId_organizationId: { userId, organizationId } },
    include: { organization: true },
  });

  if (!membership || membership.status !== "ACTIVE") {
    throw new HttpError(403, "You do not have access to this organization");
  }

  return membership;
}

export async function updateOrganization(organizationId, data) {
  if (data.slug) {
    const conflict = await prisma.organization.findFirst({
      where: { slug: data.slug, NOT: { id: organizationId } },
    });
    if (conflict) {
      throw new HttpError(409, "An organization with this slug already exists", {
        slug: "This slug is already taken",
      });
    }
  }

  return prisma.organization.update({
    where: { id: organizationId },
    data,
  });
}

export async function listOrganizationMembers(organizationId, { role, status } = {}) {
  return prisma.membership.findMany({
    where: {
      organizationId,
      ...(role && { role }),
      ...(status && { status }),
    },
    include: { user: { select: safeUserSelect } },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
  });
}

async function countActiveAdmins(organizationId) {
  return prisma.membership.count({
    where: { organizationId, role: "ADMIN", status: "ACTIVE" },
  });
}

export async function updateOrganizationMember(organizationId, memberId, updates) {
  // Always scope by organizationId so an admin can never modify another org's membership.
  const target = await prisma.membership.findFirst({
    where: { id: memberId, organizationId },
  });

  if (!target) {
    throw new HttpError(404, "Member not found in this organization");
  }

  const isCurrentlyActiveAdmin = target.role === "ADMIN" && target.status === "ACTIVE";
  const nextRole = updates.role ?? target.role;
  const nextStatus = updates.status ?? target.status;
  const willRemainActiveAdmin = nextRole === "ADMIN" && nextStatus === "ACTIVE";

  if (isCurrentlyActiveAdmin && !willRemainActiveAdmin) {
    const adminCount = await countActiveAdmins(organizationId);
    if (adminCount <= 1) {
      throw new HttpError(400, "Cannot demote or suspend the last active admin");
    }
  }

  const wasActiveAgent = target.role === "AGENT" && target.status === "ACTIVE";
  const becomesActiveAgent = nextRole === "AGENT" && nextStatus === "ACTIVE";
  if (!wasActiveAgent && becomesActiveAgent) {
    await assertCanAddAgent(organizationId);
  }

  return prisma.membership.update({
    where: { id: target.id },
    data: updates,
    include: { user: { select: safeUserSelect } },
  });
}

export async function removeOrganizationMember(organizationId, memberId) {
  const target = await prisma.membership.findFirst({
    where: { id: memberId, organizationId },
  });

  if (!target) {
    throw new HttpError(404, "Member not found in this organization");
  }

  if (target.role === "ADMIN" && target.status === "ACTIVE") {
    const adminCount = await countActiveAdmins(organizationId);
    if (adminCount <= 1) {
      throw new HttpError(400, "Cannot remove the last active admin");
    }
  }

  await prisma.membership.delete({ where: { id: target.id } });
}

export async function createInvitation(organizationId, invitedById, { email, role }) {
  if (role === "AGENT") {
    await assertCanAddAgent(organizationId);
  }

  const existingMember = await prisma.membership.findFirst({
    where: { organizationId, user: { email } },
  });
  if (existingMember) {
    throw new HttpError(409, "This user is already a member of the organization");
  }

  const existingInvite = await prisma.invitation.findFirst({
    where: { organizationId, email, status: "PENDING", expiresAt: { gt: new Date() } },
  });
  if (existingInvite) {
    throw new HttpError(409, "A pending invitation already exists for this email");
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  const rawToken = crypto.randomBytes(24).toString("hex");
  const tokenHash = hashInvitationToken(rawToken);
  const expiresAt = new Date(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000);

  const [invitation, org] = await Promise.all([
    prisma.invitation.create({
      data: {
        organizationId,
        invitedById,
        email,
        role,
        tokenHash,
        expiresAt,
      },
      select: safeInvitationSelect,
    }),
    prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } }),
  ]);

  // Attempt optional SMTP delivery without blocking or failing invitation creation.
  const inviteUrl = `${env.clientUrl}/invitations/accept?token=${rawToken}`;
  const emailDelivery = await sendInvitationEmail({
    to: email,
    organizationName: org?.name || "ResolveX",
    role,
    inviteUrl,
  });

  return { invitation, rawToken, userExists: Boolean(existingUser), emailDelivery };
}

export async function listInvitations(organizationId) {
  return prisma.invitation.findMany({
    where: { organizationId },
    select: safeInvitationSelect,
    orderBy: { createdAt: "desc" },
  });
}

export async function revokeInvitation(organizationId, invitationId) {
  const invitation = await prisma.invitation.findFirst({
    where: { id: invitationId, organizationId },
  });

  if (!invitation) {
    throw new HttpError(404, "Invitation not found in this organization");
  }
  if (invitation.status !== "PENDING") {
    throw new HttpError(400, "Only pending invitations can be revoked");
  }

  return prisma.invitation.update({
    where: { id: invitation.id },
    data: { status: "REVOKED", revokedAt: new Date() },
    select: safeInvitationSelect,
  });
}

export async function acceptInvitation(user, token) {
  if (!token || typeof token !== "string") {
    throw new HttpError(400, "Invitation token is required");
  }

  const tokenHash = hashInvitationToken(token.trim());
  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash },
    include: { organization: true },
  });

  if (!invitation) {
    throw new HttpError(404, "Invitation is invalid");
  }
  if (invitation.status === "REVOKED") {
    throw new HttpError(410, "This invitation has been revoked");
  }
  if (invitation.status === "ACCEPTED") {
    throw new HttpError(409, "This invitation has already been used");
  }
  if (invitation.expiresAt < new Date()) {
    throw new HttpError(410, "This invitation has expired");
  }
  if (invitation.email !== user.email.toLowerCase()) {
    throw new HttpError(403, "This invitation was sent to a different email address");
  }
  if (invitation.role === "AGENT") {
    await assertCanAddAgent(invitation.organizationId);
  }

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId: invitation.organizationId,
        },
      },
    });

    const membership = existing
      ? await tx.membership.update({
          where: { id: existing.id },
          data: { role: invitation.role, status: "ACTIVE" },
        })
      : await tx.membership.create({
          data: {
            userId: user.id,
            organizationId: invitation.organizationId,
            role: invitation.role,
            status: "ACTIVE",
          },
        });

    await tx.invitation.update({
      where: { id: invitation.id },
      data: { status: "ACCEPTED", acceptedAt: new Date() },
    });

    return { organization: invitation.organization, membership };
  });

  await notifyOrganizationAdmins(invitation.organizationId, {
    excludeUserId: user.id,
    type: "INVITATION_ACCEPTED",
    title: `${user.name} joined ${invitation.organization.name}`,
    message: `${user.name} (${user.email}) accepted their invitation as ${invitation.role}.`,
    dedupeKey: `invite-accepted:${invitation.id}`,
  }).catch(() => {});

  return result;
}
