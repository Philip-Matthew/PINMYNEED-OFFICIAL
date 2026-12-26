const STYLES = {
  Open: {
    label: 'Open',
    dot: 'bg-emerald-500',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  Planned: {
    label: 'Planning to open',
    dot: 'bg-amber-500',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  Fulfilled: {
    label: 'Opened',
    dot: 'bg-sky-500',
    classes: 'bg-sky-50 text-sky-800 border-sky-200',
  },
};

export default function StatusBadge({ status = 'Open', compact = false }) {
  const meta = STYLES[status] || STYLES.Open;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${meta.classes} ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
      {compact ? status : meta.label}
    </span>
  );
}
