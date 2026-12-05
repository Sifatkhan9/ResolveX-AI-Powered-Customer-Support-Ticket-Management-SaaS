// The base glass surface. Most page sections are wrapped in a Card.
function Card({ title, description, actions, children, className = "", padded = true }) {
  const hasHeader = title || actions;

  return (
    <section className={`glass rounded-2xl ${className}`}>
      {hasHeader && (
        <header className="flex items-start justify-between gap-4 border-b border-slate-200/60 px-5 py-4">
          <div>
            {title && <h2 className="text-sm font-semibold text-ink-900">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-ink-500">{description}</p>}
          </div>
          {actions}
        </header>
      )}
      <div className={padded ? "p-5" : ""}>{children}</div>
    </section>
  );
}

export default Card;
