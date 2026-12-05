import { useEffect, useState } from "react";
import { Building2, Link as LinkIcon, Mail, Globe, Save } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import api, { getErrorMessage, getFieldErrors } from "../services/api.js";
import Card from "../components/ui/Card.jsx";
import Input from "../components/ui/Input.jsx";
import Button from "../components/ui/Button.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import { Link } from "react-router";

function OrgSettingsPage() {
  const { currentOrg, refreshOrganizations } = useAuth();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!currentOrg) return;
    setName(currentOrg.name || "");
    setSlug(currentOrg.slug || "");
    setDescription(currentOrg.description || "");
    setContactEmail(currentOrg.contactEmail || "");
    setLogoUrl(currentOrg.logoUrl || "");
  }, [currentOrg]);

  if (!currentOrg) {
    return (
      <Card>
        <EmptyState
          icon={Building2}
          title="No active organization"
          description="Create or join an organization first to manage its settings."
          action={
            <Link to="/onboarding">
              <Button>Create organization</Button>
            </Link>
          }
        />
      </Card>
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");
    setSuccessMessage("");
    setFieldErrors({});
    setIsSaving(true);

    try {
      await api.put("/organizations/current", {
        name,
        slug,
        description,
        contactEmail,
        logoUrl,
      });
      await refreshOrganizations();
      setSuccessMessage("Organization settings updated.");
    } catch (error) {
      setFieldErrors(getFieldErrors(error));
      setFormError(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Organization settings</h2>
        <p className="mt-1 text-sm text-ink-500">
          Manage profile and contact details for <span className="font-medium text-ink-700">{currentOrg.name}</span>.
        </p>
      </div>

      <Card title="Company profile" description="Changes apply immediately across your workspace.">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-sm text-rose-700">
              {formError}
            </p>
          )}
          {successMessage && (
            <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-2.5 text-sm text-emerald-700">
              {successMessage}
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Organization name"
              icon={Building2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={fieldErrors.name}
              required
            />
            <Input
              label="Slug"
              icon={LinkIcon}
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              error={fieldErrors.slug}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Contact email"
              type="email"
              icon={Mail}
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              error={fieldErrors.contactEmail}
            />
            <Input
              label="Logo URL"
              type="url"
              icon={Globe}
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              error={fieldErrors.logoUrl}
            />
          </div>

          <div>
            <label htmlFor="settings-description" className="mb-1.5 block text-sm font-medium text-ink-700">
              Description
            </label>
            <textarea
              id="settings-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white/70 p-3 text-sm text-ink-900 placeholder:text-ink-400 outline-none focus:border-brand-500 focus:bg-white focus:ring-4 focus:ring-brand-500/10"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.description}</p>
            )}
          </div>

          <Button type="submit" icon={Save} isLoading={isSaving}>
            Save changes
          </Button>
        </form>
      </Card>
    </div>
  );
}

export default OrgSettingsPage;
