import { Navigate, Outlet, useLocation } from "react-router";
import { getRoleHomePath, useAuth } from "../../context/AuthContext.jsx";
import Spinner from "../ui/Spinner.jsx";

function FullScreenLoader() {
  return (
    <div className="grid min-h-screen place-items-center">
      <Spinner size="lg" label="Checking session..." />
    </div>
  );
}

export function ProtectedRoute({ allowedRoles }) {
  const { user, effectiveRole, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <FullScreenLoader />;

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(effectiveRole)) {
    return <Navigate to={getRoleHomePath(effectiveRole)} replace />;
  }

  return <Outlet />;
}

export function GuestRoute() {
  const { user, effectiveRole, isLoading } = useAuth();

  if (isLoading) return <FullScreenLoader />;

  if (user) {
    return <Navigate to={getRoleHomePath(effectiveRole)} replace />;
  }

  return <Outlet />;
}
