import { Menu, Search, Bell } from "lucide-react";

function Navbar({ title, onMenuClick }) {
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

      <h1 className="text-base font-semibold text-ink-900">{title}</h1>

      <div className="ml-auto flex items-center gap-2">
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
            className="h-9 w-64 rounded-lg border border-slate-200/80 bg-white/60 pr-3 pl-9 text-sm placeholder:text-ink-400 disabled:cursor-not-allowed"
          />
        </div>
        <button
          type="button"
          aria-label="Notifications"
          className="rounded-lg p-2 text-ink-500 transition-colors hover:bg-white/70 hover:text-ink-900"
        >
          <Bell className="size-5" aria-hidden="true" />
        </button>
        <span
          className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-brand-100 to-violet-100 text-xs font-semibold text-brand-700 ring-2 ring-white"
          aria-label="Guest user"
        >
          G
        </span>
      </div>
    </header>
  );
}

export default Navbar;
