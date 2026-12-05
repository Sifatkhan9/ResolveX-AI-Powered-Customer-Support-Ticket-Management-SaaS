import { Navigate, Routes, Route } from "react-router";
import { getRoleHomePath, useAuth } from "./context/AuthContext.jsx";
import { GuestRoute, ProtectedRoute } from "./components/auth/ProtectedRoute.jsx";
import DashboardLayout from "./components/layout/DashboardLayout.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import OnboardingPage from "./pages/OnboardingPage.jsx";
import OrgSettingsPage from "./pages/OrgSettingsPage.jsx";
import MembersPage from "./pages/MembersPage.jsx";
import AgentsPage from "./pages/AgentsPage.jsx";
import AgentDashboardPage from "./pages/AgentDashboardPage.jsx";
import TicketsPage from "./pages/TicketsPage.jsx";
import TicketDetailPage from "./pages/TicketDetailPage.jsx";
import CategoriesPage from "./pages/CategoriesPage.jsx";
import NotificationsPage from "./pages/NotificationsPage.jsx";
import AnalyticsPage from "./pages/AnalyticsPage.jsx";
import BillingPage from "./pages/BillingPage.jsx";
import AcceptInvitationPage from "./pages/AcceptInvitationPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";

function RoleHomeRedirect() {
  const { effectiveRole } = useAuth();
  return <Navigate to={getRoleHomePath(effectiveRole)} replace />;
}

function App() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<RoleHomeRedirect />} />

        <Route element={<DashboardLayout />}>
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/invitations/accept" element={<AcceptInvitationPage />} />
          <Route path="/tickets" element={<TicketsPage />} />
          <Route path="/tickets/:id" element={<TicketDetailPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />

          <Route element={<ProtectedRoute allowedRoles={["CUSTOMER"]} />}>
            <Route path="/customer" element={<DashboardPage />} />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={["AGENT"]} />}>
            <Route path="/agent" element={<AgentDashboardPage />} />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
            <Route path="/admin" element={<DashboardPage />} />
            <Route path="/agents" element={<AgentsPage />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/billing" element={<BillingPage />} />
            <Route path="/settings" element={<OrgSettingsPage />} />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={["ADMIN", "AGENT"]} />}>
            <Route path="/members" element={<MembersPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;
