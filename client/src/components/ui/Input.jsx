import { useId } from "react";

function Input({ label, error, hint, icon: Icon, className = "", id, ...rest }) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const messageId = `${inputId}-message`;
  const message = error || hint;

  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-ink-700">
          {label}
        </label>
      )}

      <div className="relative">
        {Icon && (
          <Icon
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400"
            aria-hidden="true"
          />
        )}
        <input
          id={inputId}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={message ? messageId : undefined}
          className={`h-10 w-full rounded-lg border bg-white/70 px-3 text-sm text-ink-900 placeholder:text-ink-400 transition-colors outline-none focus:border-brand-500 focus:bg-white focus:ring-4 focus:ring-brand-500/10 ${
            Icon ? "pl-9" : ""
          } ${error ? "border-rose-400" : "border-slate-200"}`}
          {...rest}
        />
      </div>

      {message && (
        <p id={messageId} className={`mt-1.5 text-xs ${error ? "text-rose-600" : "text-ink-500"}`}>
          {message}
        </p>
      )}
    </div>
  );
}

export default Input;
