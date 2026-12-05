import { useState } from "react";
import { useNavigate } from "react-router";
import { Building2, Link as LinkIcon, Mail, Globe, KeyRound } from "lucide-react";
import { getRoleHomePath, useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage, getFieldErrors } from "../services/api.js";
import Card from "../components/ui/Card.jsx";
import Input from "../components/ui/Input.jsx";
import Button from "../components/ui/Button.jsx";

function OnboardingPage() {
  const { createOrganization, acceptInvitation } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const [inviteToken, setInviteToken] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [isJoining, setIsJoining] = useState(false);

  async function handleCreate(event) {
    event.preventDefault();
    setFormError("");
    setFieldErrors({});
    setIsCreating(true);

    try {
      const { membership } = await createOrganization({
        name,
        slug: slug || undefined,
        description: description || undefined,
        contactEmail: contactEmail || undefined,
        logoUrl: logoUrl || undefined,
      });
      navigate(getRoleHomePath(membership.role), { replace: true });
    } catch (error) {
      setFieldErrors(getFieldErrors(error));
      setFormError(getErrorMessage(error));
    } finally {
      setIsCreating(false);
    }
  }

  async function handleJoin(event) {
    event.preventDefault();
    setInviteError("");
    if (!inviteToken.trim()) {
      setInviteError("Please paste an invitation token");
      return;
    }

    setIsJoining(true);
    try {
      const { membership } = await acceptInvitation(inviteToken.trim());
      navigate(getRoleHomePath(membership.role), { replace: true });
    } catch (error) {
      setInviteError(getErrorMessage(error));
    } finally {
      setIsJoining(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Organization workspace</h2>
        <p className="mt-1 text-sm text-ink-500">
          Create a new company workspace or join an existing one with an invitation token.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card
          title="Create organization"
          description="You will automatically become the ADMIN of this workspace."
          className="lg:col-span-2"
        >
          <form onSubmit={handleCreate} noValidate className="space-y-4">
            {formError && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-sm text-rose-700">
                {formError}
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Company name"
                placeholder="TechStore Inc."
                icon={Building2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                error={fieldErrors.name}
                required
              />
              <Input
                label="Workspace slug (optional)"
                placeholder="techstore"
                icon={LinkIcon}
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                error={fieldErrors.slug}
                hint="Auto-generated from name if left blank."
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Support email (optional)"
                type="email"
                placeholder="support@techstore.com"
                icon={Mail}
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                error={fieldErrors.contactEmail}
              />
              <Input
                label="Logo URL (optional)"
                type="url"
                placeholder="https://techstore.com/logo.png"
                icon={Globe}
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                error={fieldErrors.logoUrl}
              />
            </div>

            <div>
              <label htmlFor="org-description" className="mb-1.5 block text-sm font-medium text-ink-700">
                Description (optional)
              </label>
              <textarea
                id="org-description"
                rows={3}
                placeholder="Briefly describe your company or support team..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white/70 p-3 text-sm text-ink-900 placeholder:text-ink-400 outline-none focus:border-brand-500 focus:bg-white focus:ring-4 focus:ring-brand-500/10"
              />
              {fieldErrors.description && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.description}</p>
              )}
            </div>

            <Button type="submit" isLoading={isCreating}>
              Create organization
            </Button>
          </form>
        </Card>

        <Card title="Join with invitation" description="Have an invite token from an admin?">
          <form onSubmit={handleJoin} className="space-y-4">
            {inviteError && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-sm text-rose-700">
                {inviteError}
              </p>
            )}
            <Input
              label="Invitation token"
              placeholder="Paste token here"
              icon={KeyRound}
              value={inviteToken}
              onChange={(e) => setInviteToken(e.target.value)}
            />
            <Button type="submit" variant="secondary" isLoading={isJoining} className="w-full">
              Join organization
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

export default OnboardingPage;
