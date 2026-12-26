import { Link, Navigate } from 'react-router-dom';
import { MapPin, ThumbsUp, Store, ShieldCheck, Flame, ArrowRight, LocateFixed } from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';
import { CATEGORIES } from '../lib/categories.js';

export default function LandingPage() {
  const { user, loading } = useAuth();

  if (!loading && user) {
    return <Navigate to={user.role === 'business' ? '/business' : '/map'} replace />;
  }

  return (
    <main className="min-h-[calc(100vh-3.5rem)] bg-gradient-to-b from-brand-50/70 via-white to-slate-50">
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-12 md:pb-20 md:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white px-3.5 py-1 text-xs font-semibold text-brand-700 shadow-sm">
            <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
            Location-based community demand map
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl md:text-6xl">
            Tell your neighborhood what&apos;s <span className="text-brand-600">missing</span>.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            <strong>PIN MY NEED</strong> lets residents pin everyday essentials their street lacks
            and upvote others. Business owners turn those real local signals into high-confidence
            store locations—without seeing anyone&apos;s personal details.
          </p>

          {/* Dual role CTA buttons */}
          <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <Link
              to="/auth?mode=signup&role=people"
              className="group inline-flex items-center justify-center gap-2 rounded-2xl bg-brand-600 px-7 py-4 text-base font-bold text-white shadow-lg shadow-brand-600/20 transition hover:bg-brand-700"
            >
              <MapPin className="h-5 w-5" aria-hidden="true" />
              I have a need
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <Link
              to="/auth?mode=signup&role=business"
              className="group inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-slate-900 bg-slate-900 px-7 py-4 text-base font-bold text-white shadow-lg shadow-slate-900/15 transition hover:bg-slate-800"
            >
              <Store className="h-5 w-5" aria-hidden="true" />
              I own a business
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>

          <p className="mt-4 text-sm text-slate-500">
            Already have an account?{' '}
            <Link to="/auth?mode=login" className="font-semibold text-brand-700 underline underline-offset-2 hover:text-brand-800">
              Log in here
            </Link>
          </p>
        </div>

        {/* Visual Category Strip */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-2">
          {CATEGORIES.map(({ key, shortLabel, color, icon: Icon }) => (
            <span
              key={key}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm"
            >
              <span
                className="flex h-5 w-5 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: color }}
              >
                <Icon className="h-3 w-3" aria-hidden="true" />
              </span>
              {shortLabel}
            </span>
          ))}
        </div>
      </section>

      {/* Two-sided explainer */}
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="grid gap-6 md:grid-cols-2">
          <article className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
              <ThumbsUp className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">For People</h2>
            <p className="mt-1 text-sm text-slate-600">Make your street&apos;s missing shops visible.</p>
            <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
              <li className="flex gap-2">
                <span className="font-bold text-brand-600">1.</span>
                Click anywhere on the map to pin a tea shop, pharmacy, ATM, or more.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-brand-600">2.</span>
                Smart duplicate checks within 200 m help neighbors rally behind one pin.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-brand-600">3.</span>
                Track status updates when a business marks a need as <em>Planning to open</em> or <em>Opened</em>.
              </li>
            </ul>
          </article>

          <article className="rounded-3xl border border-slate-200 bg-slate-900 p-7 text-white shadow-sm">
            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-500/20 text-accent-500">
              <Flame className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold">For Business Owners</h2>
            <p className="mt-1 text-sm text-slate-300">Open your next branch where demand already exists.</p>
            <ul className="mt-5 space-y-2.5 text-sm text-slate-200">
              <li className="flex gap-2">
                <span className="font-bold text-accent-500">1.</span>
                Switch between pins and a live demand heatmap filtered by category, radius, and date.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-accent-500">2.</span>
                Explore ranked 500 m hotspots with deduplicated supporter scores and 30-day trends.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-accent-500">3.</span>
                Save promising areas to your watchlist and notify residents when you plan to open.
              </li>
            </ul>
          </article>
        </div>

        {/* Privacy pill */}
        <div className="mt-8 flex flex-col items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-5 py-4 text-center sm:flex-row sm:text-left">
          <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          <p className="text-sm font-medium text-emerald-900">
            Privacy-first by design: Business owners only ever see aggregated supporter totals—never
            the names, emails, or identities of residents.
          </p>
        </div>
      </section>
    </main>
  );
}
