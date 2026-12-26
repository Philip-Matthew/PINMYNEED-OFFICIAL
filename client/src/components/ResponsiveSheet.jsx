import { X } from 'lucide-react';
import { useEffect } from 'react';

/**
 * Responsive container:
 * - On desktop (md+): anchored side panel overlaying the map right edge
 * - On mobile (<md): bottom sheet with handle & Escape key dismissal
 */
export default function ResponsiveSheet({ open, onClose, title, subtitle, children, widthClass = 'md:w-[400px]' }) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="region"
      aria-label={title || 'Details panel'}
      className={`fixed inset-x-0 bottom-0 z-30 flex max-h-[78vh] flex-col rounded-t-2xl border-t border-slate-200 bg-white shadow-sheet transition-transform md:inset-x-auto md:bottom-4 md:right-4 md:top-[4.5rem] md:max-h-none md:rounded-2xl md:border md:shadow-panel ${widthClass}`}
    >
      {/* Mobile drag indicator */}
      <div className="flex justify-center pt-2 md:hidden" aria-hidden="true">
        <div className="h-1 w-10 rounded-full bg-slate-300" />
      </div>

      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <div className="min-w-0">
          {title && <h2 className="truncate text-base font-bold text-slate-900">{title}</h2>}
          {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-4 py-3">{children}</div>
    </div>
  );
}
