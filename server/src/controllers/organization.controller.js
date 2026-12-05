import env from "../config/env.js";
import { ORG_COOKIE_NAME } from "../middleware/orgAuth.js";
import {
  validateCreateOrgInput,
  validateUpdateOrgInput,
  validateMemberUpdateInput,
  validateInvitationInput,
} from "../utils/orgValidators.js";
import {
  createOrganizationWithAdmin,
  listUserOrganizations,
  verifyUserOrgMembership,
  updateOrganization,
  listOrganizationMembers,
  updateOrganizationMember,
  removeOrganizationMember,
  createInvitation,
  listInvitations,
  revokeInvitation,
  acceptInvitation,
} from "../services/organization.service.js";

function setOrgCookie(res, organizationId) {
  res.cookie(ORG_COOKIE_NAME, organizationId, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.cookieSameSite,
    path: "/",
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

export async function createOrg(req, res) {
  const input = validateCreateOrgInput(req.body ?? {});
  const { organization, membership } = await createOrganizationWithAdmin(req.user.id, input);

  setOrgCookie(res, organization.id);
  res.status(201).json({ organization, membership });
}

export async function listMyOrgs(req, res) {
  const organizations = await listUserOrganizations(req.user.id);
  res.json({ organizations });
}

export async function switchOrg(req, res) {
  const { organizationId } = req.body ?? {};
  const membership = await verifyUserOrgMembership(req.user.id, organizationId);

  setOrgCookie(res, membership.organization.id);
  res.json({
    organization: membership.organization,
    membership: {
      id: membership.id,
      role: membership.role,
      status: membership.status,
      organizationId: membership.organizationId,
    },
  });
}

export function getCurrentOrg(req, res) {
  res.json({ organization: req.organization, membership: req.membership });
}

export async function updateCurrentOrg(req, res) {
  const updates = validateUpdateOrgInput(req.body ?? {});
  const organization = await updateOrganization(req.organization.id, updates);
  res.json({ organization });
}

export async function getMembers(req, res) {
  const { role, status } = req.query;
  const members = await listOrganizationMembers(req.organization.id, { role, status });
  res.json({ members });
}

export async function updateMember(req, res) {
  const updates = validateMemberUpdateInput(req.body ?? {});
  const member = await updateOrganizationMember(req.organization.id, req.params.memberId, updates);
  res.json({ member });
}

export async function removeMember(req, res) {
  await removeOrganizationMember(req.organization.id, req.params.memberId);
  res.json({ message: "Member removed from organization" });
}

export async function sendInvitation(req, res) {
  const input = validateInvitationInput(req.body ?? {});
  const { invitation, rawToken, userExists } = await createInvitation(
    req.organization.id,
    req.user.id,
    input
  );

  res.status(201).json({
    invitation,
    userExists,
    // Safe dev-mode flow: never expose raw invitation tokens in production responses.
    ...(!env.isProduction && {
      devToken: rawToken,
      devInviteLink: `/invitations/accept?token=${rawToken}`,
    }),
    emailDelivery: {
      sent: false,
      reason: "Email delivery is not configured yet (scheduled for Phase 8).",
    },
  });
}

export async function getInvitations(req, res) {
  const invitations = await listInvitations(req.organization.id);
  res.json({ invitations });
}

export async function cancelInvitation(req, res) {
  const invitation = await revokeInvitation(req.organization.id, req.params.invitationId);
  res.json({ invitation });
}

export async function acceptOrgInvitation(req, res) {
  const { token } = req.body ?? {};
  const { organization, membership } = await acceptInvitation(req.user, token);

  setOrgCookie(res, organization.id);
  res.json({ organization, membership });
}
