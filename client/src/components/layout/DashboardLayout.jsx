import { useState } from "react";
import { Outlet, useLocation } from "react-router";
import Sidebar from "./Sidebar.jsx";
import Navbar from "./Navbar.jsx";

const pageTitles = {
  "/": "Dashboard",
  "/customer": "Customer Dashboard",
  "/agent": "Agent Workspace",
  "/admin": "Admin Console",
  "/onboarding": "Workspace Onboarding",
  "/tickets": "Support Tickets",
  "/categories": "Ticket Categories",
  "/notifications": "Notifications",
  "/analytics": "Analytics & Reporting",
  "/billing": "Subscription & Billing",
  "/members": "Organization Members",
  "/agents": "Agent Management",
  "/settings": "Organization Settings",
  "/invitations/accept": "Accept Invitation",
};

// Shared shell for all logged-in pages: sidebar + top navbar + page content.
function DashboardLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const location = useLocation();
  const title = pageTitles[location.pathname] || "ResolveX";

  return (
    <div className="min-h-screen">
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      {/* Dark overlay behind the sidebar on small screens */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/20 backdrop-blur-[2px] lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="lg:pl-64">
        <Navbar title={title} onMenuClick={() => setIsSidebarOpen(true)} />
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
