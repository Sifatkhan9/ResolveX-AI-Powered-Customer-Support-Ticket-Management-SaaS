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
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <FullScreenLoader />;

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getRoleHomePath(user.role)} replace />;
  }

  return <Outlet />;
}

export function GuestRoute() {
  const { user, isLoading } = useAuth();

  if (isLoading) return <FullScreenLoader />;

  if (user) {
    return <Navigate to={getRoleHomePath(user.role)} replace />;
  }

  return <Outlet />;
}
