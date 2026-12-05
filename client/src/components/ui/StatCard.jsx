const toneClasses = {
  brand: "bg-brand-50 text-brand-600",
  green: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  rose: "bg-rose-50 text-rose-600",
};

// Dashboard metric card: icon + label + big value + optional footer text.
function StatCard({ label, value, icon: Icon, tone = "brand", footer, isLoading = false }) {
  return (
    <div className="glass rounded-2xl p-5 transition-shadow duration-200 hover:shadow-lg hover:shadow-brand-500/5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-ink-500">{label}</p>
        {Icon && (
          <span className={`grid size-9 place-items-center rounded-lg ${toneClasses[tone]}`}>
            <Icon className="size-4.5" aria-hidden="true" />
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="mt-3 h-8 w-24 animate-pulse rounded-md bg-slate-200/70" />
      ) : (
        <p className="mt-3 text-2xl font-semibold tracking-tight text-ink-900">{value}</p>
      )}

      {footer && <p className="mt-1 text-xs text-ink-500">{footer}</p>}
    </div>
  );
}

export default StatCard;
