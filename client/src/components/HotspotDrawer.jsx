import { useState } from 'react';
import {
  Users,
  Bookmark,
  BookmarkCheck,
  MapPin,
  TrendingUp,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { getCategoryMeta } from '../lib/categories.js';

export default function HotspotDrawer({
  hotspot,
  isSaved = false,
  onSaveWatchlist,
  onOpenPin,
}) {
  const [saving, setSaving] = useState(false);

  if (!hotspot) return null;
  const meta = getCategoryMeta(hotspot.category);
  const Icon = meta.icon;

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveWatchlist?.(hotspot);
    } finally {
      setSaving(false);
    }
  };

  const trend = Array.isArray(hotspot.trend30d) ? hotspot.trend30d : [];
  const last7 = trend.slice(-7).reduce((sum, d) => sum + (d.dailyNew || 0), 0);

  return (
    <div className="space-y-4">
      {/* Header summary */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
            style={{ backgroundColor: meta.color }}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
              Rank #{hotspot.rank} · 500 m hotspot
            </span>
            <h3 className="text-base font-bold text-slate-900">{hotspot.category}</h3>
            <p className="flex items-center gap-1 text-xs text-slate-500">
              <MapPin className="h-3 w-3" /> {hotspot.areaName}
            </p>
          </div>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-slate-900 p-3 text-white">
          <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-300">
            <Users className="h-3 w-3 text-accent-500" /> Score
          </p>
          <p className="mt-1 text-2xl font-extrabold">{hotspot.demandScore}</p>
          <p className="text-[10px] text-slate-400">unique supporters</p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            Open Pins
          </p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{hotspot.pinCount}</p>
          <p className="text-[10px] text-slate-400">within 500 m</p>
        </div>
        <div className="rounded-2xl bg-emerald-50 p-3">
          <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
            <TrendingUp className="h-3 w-3" /> 7-Day
          </p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-800">+{last7}</p>
          <p className="text-[10px] text-emerald-600">new supporters</p>
        </div>
      </div>

      {/* Save to Watchlist */}
      <button
        type="button"
        disabled={saving || isSaved}
        onClick={handleSave}
        className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
          isSaved
            ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
            : 'bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60'
        }`}
      >
        {saving ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : isSaved ? (
          <>
            <BookmarkCheck className="h-4 w-4" /> Saved to watchlist
          </>
        ) : (
          <>
            <Bookmark className="h-4 w-4" /> Save location to watchlist
          </>
        )}
      </button>

      {/* 30-day trend chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600">
            30-Day Supporter Trend
          </h4>
          <span className="text-[10px] text-slate-400">Deduplicated cumulative</span>
        </div>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="pmnTrendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={meta.color} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={meta.color} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: '#64748b' }}
                interval={5}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 10, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid #e2e8f0',
                  fontSize: 12,
                }}
                formatter={(val) => [`${val} supporters`, 'Total']}
              />
              <Area
                type="monotone"
                dataKey="cumulativeSupporters"
                stroke={meta.color}
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#pmnTrendFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Pins in this hotspot (anonymized) */}
      <div>
        <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600">
          Needs inside this hotspot ({hotspot.pins?.length || 0})
        </h4>
        <ul className="space-y-2">
          {(hotspot.pins || []).map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onOpenPin?.(p)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-left transition hover:border-slate-300 hover:bg-white"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900">{p.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {p.supporterCount} supporter{p.supporterCount === 1 ? '' : 's'} · {p.areaName}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
        Demand scores count each unique resident once across all pins in this 500 m area.
        Personal identities are never shared.
      </p>
    </div>
  );
}
