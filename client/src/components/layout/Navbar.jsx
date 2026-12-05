import { Menu, Search, Bell, LogOut } from "lucide-react";
import { useNavigate } from "react-router";
import { useAuth } from "../../context/AuthContext.jsx";
import Badge from "../ui/Badge.jsx";
import Button from "../ui/Button.jsx";

const roleTone = {
  ADMIN: "brand",
  AGENT: "amber",
  CUSTOMER: "green",
};

function getInitials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "U";
}

function Navbar({ title, onMenuClick }) {
  const { user, effectiveRole, currentOrg, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-white/60 bg-white/50 px-4 backdrop-blur-md sm:px-6">
      <button
        type="button"
        onClick={onMenuClick}
        aria-label="Open menu"
        className="rounded-md p-2 text-ink-600 hover:bg-white/70 lg:hidden"
      >
        <Menu className="size-5" aria-hidden="true" />
      </button>

      <div className="flex items-center gap-2.5">
        <h1 className="text-base font-semibold text-ink-900">{title}</h1>
        {currentOrg && (
          <span className="hidden rounded-full border border-slate-200/80 bg-white/70 px-2.5 py-0.5 text-xs font-medium text-ink-600 sm:inline-block">
            {currentOrg.name}
          </span>
        )}
      </div>

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        {/* Search and notifications are wired up in later phases */}
        <div className="relative hidden md:block">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400"
            aria-hidden="true"
          />
          <input
            type="search"
            placeholder="Search tickets..."
            aria-label="Search tickets"
            disabled
            className="h-9 w-56 rounded-lg border border-slate-200/80 bg-white/60 pr-3 pl-9 text-sm placeholder:text-ink-400 disabled:cursor-not-allowed"
          />
        </div>
        <button
          type="button"
          aria-label="Notifications"
          className="rounded-lg p-2 text-ink-500 transition-colors hover:bg-white/70 hover:text-ink-900"
        >
          <Bell className="size-5" aria-hidden="true" />
        </button>

        {user && (
          <div className="flex items-center gap-2.5 border-l border-slate-200/70 pl-2 sm:pl-3">
            <span
              className="grid size-8 place-items-center rounded-full bg-gradient-to-br from-brand-100 to-violet-100 text-xs font-semibold text-brand-700 ring-2 ring-white"
              title={user.name}
            >
              {getInitials(user.name)}
            </span>
            <div className="hidden text-left sm:block">
              <p className="text-xs font-semibold leading-tight text-ink-900">{user.name}</p>
              <Badge tone={roleTone[effectiveRole] || "neutral"}>{effectiveRole}</Badge>
            </div>
            <Button variant="ghost" size="sm" icon={LogOut} onClick={handleLogout}>
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}

export default Navbar;
