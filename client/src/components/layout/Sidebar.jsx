import { NavLink, useNavigate } from "react-router";
import {
  LayoutDashboard,
  Ticket,
  Tag,
  Bell,
  Users,
  UserCheck,
  BarChart3,
  CreditCard,
  Settings,
  Sparkles,
  Plus,
  X,
} from "lucide-react";
import { getRoleHomePath, useAuth } from "../../context/AuthContext.jsx";

function getNavigationItems(dashboardPath, role) {
  const isAdmin = role === "ADMIN";
  const isStaff = role === "ADMIN" || role === "AGENT";

  return [
    { label: "Dashboard", to: dashboardPath, icon: LayoutDashboard, ready: true },
    { label: "Tickets", to: "/tickets", icon: Ticket, ready: true },
    { label: "Notifications", to: "/notifications", icon: Bell, ready: true },
    ...(isAdmin ? [{ label: "Categories", to: "/categories", icon: Tag, ready: true }] : []),
    ...(isAdmin ? [{ label: "Agents", to: "/agents", icon: UserCheck, ready: true }] : []),
    ...(isStaff ? [{ label: "Members", to: "/members", icon: Users, ready: true }] : []),
    { label: "Analytics", to: "/analytics", icon: BarChart3, ready: true },
    ...(isAdmin ? [{ label: "Billing", to: "/billing", icon: CreditCard, ready: true }] : []),
    ...(isAdmin ? [{ label: "Settings", to: "/settings", icon: Settings, ready: true }] : []),
  ];
}

function NavItem({ item, onNavigate }) {
  const Icon = item.icon;
  const baseClasses = "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium";

  if (!item.ready) {
    return (
      <span className={`${baseClasses} cursor-not-allowed text-ink-400`} aria-disabled="true">
        <Icon className="size-4" aria-hidden="true" />
        {item.label}
        <span className="ml-auto rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-ink-500 uppercase">
          Soon
        </span>
      </span>
    );
  }

  return (
    <NavLink
      to={item.to}
      end
      onClick={onNavigate}
      className={({ isActive }) =>
        `${baseClasses} transition-colors ${
          isActive
            ? "bg-white text-brand-700 shadow-sm ring-1 ring-slate-200/70"
            : "text-ink-600 hover:bg-white/60 hover:text-ink-900"
        }`
      }
    >
      <Icon className="size-4" aria-hidden="true" />
      {item.label}
    </NavLink>
  );
}

function Sidebar({ isOpen, onClose }) {
  const { effectiveRole, organizations, currentOrg, switchOrganization } = useAuth();
  const navigate = useNavigate();
  const navigationItems = getNavigationItems(getRoleHomePath(effectiveRole), effectiveRole);

  async function handleOrgSwitch(event) {
    const orgId = event.target.value;
    if (!orgId) return;
    const data = await switchOrganization(orgId);
    onClose();
    navigate(getRoleHomePath(data.membership.role), { replace: true });
  }

  return (
    <aside
      className={`glass fixed inset-y-0 left-0 z-40 flex w-64 flex-col rounded-none border-y-0 border-l-0 transition-transform duration-200 lg:translate-x-0 ${
        isOpen ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <div className="flex h-16 items-center justify-between px-5">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-brand-500 to-violet-500 text-white shadow-md shadow-brand-500/30">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          <span className="text-base font-semibold tracking-tight">ResolveX</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="rounded-md p-1.5 text-ink-500 hover:bg-white/70 lg:hidden"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      {/* Workspace Switcher */}
      <div className="border-y border-slate-200/60 px-3 py-3">
        {organizations.length > 0 ? (
          <div className="space-y-1.5">
            <label htmlFor="org-switcher" className="block px-1 text-[11px] font-semibold tracking-wide text-ink-400 uppercase">
              Workspace
            </label>
            <select
              id="org-switcher"
              value={currentOrg?.id || ""}
              onChange={handleOrgSwitch}
              className="h-9 w-full rounded-lg border border-slate-200/80 bg-white/80 px-2.5 text-xs font-medium text-ink-900 outline-none focus:border-brand-500"
            >
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name} ({org.role})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <p className="px-1 text-xs text-ink-500">No workspace yet</p>
        )}

        <NavLink
          to="/onboarding"
          onClick={onClose}
          className="mt-2 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-brand-600 transition-colors hover:bg-white/60"
        >
          <Plus className="size-3.5" aria-hidden="true" />
          New / join workspace
        </NavLink>
      </div>

      <nav aria-label="Main" className="flex-1 space-y-1 px-3 py-4">
        {navigationItems.map((item) => (
          <NavItem key={item.label} item={item} onNavigate={onClose} />
        ))}
      </nav>

      <p className="px-5 py-4 text-xs text-ink-400">ResolveX v1.0 · Phase 10</p>
    </aside>
  );
}

export default Sidebar;
