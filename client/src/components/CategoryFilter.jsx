import { CATEGORIES } from '../lib/categories.js';

export default function CategoryFilter({ selected, onChange, includeAll = true }) {
  return (
    <div
      role="group"
      aria-label="Filter by category"
      className="no-scrollbar flex items-center gap-1.5 overflow-x-auto py-1"
    >
      {includeAll && (
        <button
          type="button"
          onClick={() => onChange('All')}
          aria-pressed={selected === 'All'}
          className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
            selected === 'All'
              ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
              : 'border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50'
          }`}
        >
          All
        </button>
      )}
      {CATEGORIES.map(({ key, shortLabel, color, icon: Icon }) => {
        const active = selected === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onChange(active && includeAll ? 'All' : key)}
            aria-pressed={active}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold shadow-sm transition ${
              active
                ? 'border-transparent text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
            style={active ? { backgroundColor: color } : undefined}
          >
            <Icon className="h-3.5 w-3.5" style={!active ? { color } : undefined} aria-hidden="true" />
            {shortLabel}
          </button>
        );
      })}
    </div>
  );
}
