import { useNavigate } from "react-router";
import { Compass } from "lucide-react";
import EmptyState from "../components/ui/EmptyState.jsx";
import Button from "../components/ui/Button.jsx";

function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="grid min-h-screen place-items-center p-6">
      <div className="glass w-full max-w-md rounded-2xl">
        <EmptyState
          icon={Compass}
          title="Page not found"
          description="The page you are looking for doesn't exist or has been moved."
          action={
            <Button variant="secondary" onClick={() => navigate("/")}>
              Back to dashboard
            </Button>
          }
        />
      </div>
    </div>
  );
}

export default NotFoundPage;
