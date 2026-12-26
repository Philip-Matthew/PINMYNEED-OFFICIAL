import { useState } from 'react';
import {
  ThumbsUp,
  Users,
  MapPin,
  Calendar,
  Pencil,
  Trash2,
  Flag,
  Loader2,
  CheckCircle2,
  Store,
  AlertCircle,
} from 'lucide-react';
import { getCategoryMeta, REPORT_REASONS } from '../lib/categories.js';
import StatusBadge from './StatusBadge.jsx';

function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function PinDetail({
  pin,
  role, // 'people' | 'business'
  onToggleVote,
  onEdit,
  onDelete,
  onReport,
  onUpdateStatus,
  voting = false,
}) {
  const meta = getCategoryMeta(pin.category);
  const Icon = meta.icon;

  const [showReport, setShowReport] = useState(false);
  const [reason, setReason] = useState('Spam');
  const [details, setDetails] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportMsg, setReportMsg] = useState('');
  const [reportErr, setReportErr] = useState('');

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [statusNote, setStatusNote] = useState(pin.statusNote || '');
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [statusErr, setStatusErr] = useState('');

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    setReportBusy(true);
    setReportErr('');
    setReportMsg('');
    try {
      await onReport(pin.id, { reason, details: details.trim() || null });
      setReportMsg('Report submitted. Thank you for keeping the map clean.');
      setShowReport(false);
      setDetails('');
    } catch (err) {
      setReportErr(err.message || 'Could not submit report.');
    } finally {
      setReportBusy(false);
    }
  };

  const handleDeleteConfirm = async () => {
    setDeleteBusy(true);
    try {
      await onDelete(pin.id);
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleStatusChange = async (nextStatus) => {
    setStatusBusy(true);
    setStatusErr('');
    setStatusMsg('');
    try {
      await onUpdateStatus(pin.id, {
        status: nextStatus,
        statusNote: statusNote.trim() || null,
      });
      setStatusMsg(`Marked as ${nextStatus === 'Planned' ? 'Planning to open' : nextStatus === 'Fulfilled' ? 'Opened' : 'Open'}.`);
    } catch (err) {
      setStatusErr(err.message || 'Could not update status.');
    } finally {
      setStatusBusy(false);
    }
  };

  const canBusinessManage =
    role === 'business' && (pin.status === 'Open' || pin.isClaimedByMe || !pin.isClaimed);

  return (
    <div className="space-y-4">
      {/* Category & Status */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${meta.softBg}`}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          {meta.label}
        </span>
        <StatusBadge status={pin.status} />
      </div>

      {/* Title & description */}
      <div>
        <h3 className="text-lg font-bold leading-snug text-slate-900">{pin.title}</h3>
        {pin.description && (
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{pin.description}</p>
        )}
      </div>

      {/* Meta stats */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-slate-50 p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Users className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
            Supporters
          </div>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{pin.supporterCount}</p>
          <p className="text-[11px] text-slate-400">Creator + unique upvoters</p>
        </div>
        <div className="flex flex-col justify-between rounded-2xl bg-slate-50 p-3 text-xs text-slate-600">
          <div className="flex items-start gap-1.5">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span className="line-clamp-2 font-medium text-slate-800">{pin.areaName}</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
            <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
            {formatDate(pin.createdAt)}
          </div>
        </div>
      </div>

      {/* Business status note visible to everyone */}
      {pin.status !== 'Open' && pin.statusNote && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
          <p className="flex items-center gap-1.5 font-bold">
            <Store className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
            Business update
          </p>
          <p className="mt-1 text-amber-900">{pin.statusNote}</p>
        </div>
      )}

      {/* PEOPLE ACTIONS */}
      {role === 'people' && (
        <div className="space-y-3 border-t border-slate-100 pt-3">
          {pin.isOwner ? (
            <>
              <div className="rounded-xl bg-brand-50 px-3 py-2 text-xs font-medium text-brand-800">
                You pinned this need, so you&apos;re counted as its first supporter.
              </div>
              {!confirmDelete ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onEdit?.(pin)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit pin
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3">
                  <p className="text-xs font-semibold text-red-900">Delete this pin permanently?</p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      disabled={deleteBusy}
                      onClick={handleDeleteConfirm}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
                    >
                      {deleteBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                      Yes, delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="flex-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={voting}
                onClick={() => onToggleVote?.(pin)}
                className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold shadow-sm transition disabled:opacity-60 ${
                  pin.hasUpvoted
                    ? 'border-2 border-brand-600 bg-brand-50 text-brand-800 hover:bg-brand-100'
                    : 'bg-brand-600 text-white hover:bg-brand-700'
                }`}
              >
                {voting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ThumbsUp className={`h-4 w-4 ${pin.hasUpvoted ? 'fill-brand-600' : ''}`} />
                )}
                {pin.hasUpvoted ? 'Upvoted — Tap to remove' : 'Upvote this need'}
              </button>

              {reportMsg && (
                <p className="flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> {reportMsg}
                </p>
              )}
              {reportErr && (
                <p className="flex items-center gap-1.5 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {reportErr}
                </p>
              )}

              {!showReport ? (
                <button
                  type="button"
                  onClick={() => setShowReport(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-red-600"
                >
                  <Flag className="h-3.5 w-3.5" /> Report spam or issue
                </button>
              ) : (
                <form onSubmit={handleReportSubmit} className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs font-bold text-slate-800">Report this pin</p>
                  <select
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    aria-label="Report reason"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  >
                    {REPORT_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="Optional note..."
                    maxLength={300}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={reportBusy}
                      className="flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                    >
                      {reportBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                      Submit report
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowReport(false)}
                      className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      )}

      {/* BUSINESS OWNER ACTIONS */}
      {role === 'business' && (
        <div className="space-y-3 border-t border-slate-100 pt-3">
          <div className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
            Resident identities are hidden. You only see aggregated supporter demand.
          </div>

          {statusMsg && (
            <p className="flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> {statusMsg}
            </p>
          )}
          {statusErr && (
            <p className="flex items-center gap-1.5 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {statusErr}
            </p>
          )}

          {canBusinessManage ? (
            <div className="space-y-2.5">
              <label htmlFor="biz-status-note" className="block text-xs font-semibold text-slate-700">
                Update status (visible to People)
              </label>
              <input
                id="biz-status-note"
                type="text"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                maxLength={300}
                placeholder="Optional note (e.g., Opening next month near main gate)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={statusBusy || pin.status === 'Planned'}
                  onClick={() => handleStatusChange('Planned')}
                  className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-white transition hover:bg-amber-600 disabled:opacity-50"
                >
                  Planning to open
                </button>
                <button
                  type="button"
                  disabled={statusBusy || pin.status === 'Fulfilled'}
                  onClick={() => handleStatusChange('Fulfilled')}
                  className="rounded-xl bg-sky-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-sky-700 disabled:opacity-50"
                >
                  Mark Opened
                </button>
              </div>
              {pin.status !== 'Open' && pin.isClaimedByMe && (
                <button
                  type="button"
                  disabled={statusBusy}
                  onClick={() => handleStatusChange('Open')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Revert to Open
                </button>
              )}
            </div>
          ) : (
            <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Another business owner has already claimed this need.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
