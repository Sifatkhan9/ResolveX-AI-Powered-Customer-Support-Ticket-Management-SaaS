const sizeClasses = {
  sm: "size-4 border-2",
  md: "size-6 border-2",
  lg: "size-8 border-[3px]",
};

// Loading indicator. Pass `label` to show text next to it.
function Spinner({ size = "md", label }) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-sm text-ink-500">
      <span
        className={`animate-spin rounded-full border-current border-r-transparent ${sizeClasses[size]}`}
        aria-hidden="true"
      />
      {label ? <span>{label}</span> : <span className="sr-only">Loading</span>}
    </span>
  );
}

export default Spinner;
