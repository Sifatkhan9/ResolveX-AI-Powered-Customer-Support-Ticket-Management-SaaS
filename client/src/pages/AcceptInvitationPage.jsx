import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { KeyRound, CheckCircle2 } from "lucide-react";
import { getRoleHomePath, useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../services/api.js";
import Card from "../components/ui/Card.jsx";
import Input from "../components/ui/Input.jsx";
import Button from "../components/ui/Button.jsx";

function AcceptInvitationPage() {
  const [searchParams] = useSearchParams();
  const { acceptInvitation } = useAuth();
  const navigate = useNavigate();

  const [token, setToken] = useState(searchParams.get("token") || "");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleAccept(event) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const { membership } = await acceptInvitation(token.trim());
      navigate(getRoleHomePath(membership.role), { replace: true });
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <Card title="Accept organization invitation" description="Join the workspace using your invitation token.">
        <form onSubmit={handleAccept} className="space-y-4">
          {errorMessage && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-sm text-rose-700">
              {errorMessage}
            </p>
          )}
          <Input
            label="Invitation token"
            icon={KeyRound}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Paste token"
            required
          />
          <Button type="submit" icon={CheckCircle2} isLoading={isSubmitting} className="w-full">
            Accept & join organization
          </Button>
        </form>
      </Card>
    </div>
  );
}

export default AcceptInvitationPage;
