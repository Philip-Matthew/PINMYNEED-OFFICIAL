import {
  Coffee,
  ShoppingBasket,
  Pill,
  Utensils,
  Dumbbell,
  Shirt,
  BookOpen,
  Scissors,
  Landmark,
  MapPin,
} from 'lucide-react';

export const DEFAULT_CENTER = {
  lat: Number(import.meta.env.VITE_DEFAULT_LAT) || 13.0827,
  lng: Number(import.meta.env.VITE_DEFAULT_LNG) || 80.2707,
  areaName: import.meta.env.VITE_DEFAULT_AREA || 'Chennai, Tamil Nadu',
};

export const CATEGORIES = [
  {
    key: 'Tea/Coffee Shop',
    label: 'Tea/Coffee Shop',
    shortLabel: 'Tea/Coffee',
    color: '#b45309',
    bgClass: 'bg-amber-700',
    softBg: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: Coffee,
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/></svg>',
  },
  {
    key: 'Grocery',
    label: 'Grocery',
    shortLabel: 'Grocery',
    color: '#15803d',
    bgClass: 'bg-green-700',
    softBg: 'bg-green-50 text-green-800 border-green-200',
    icon: ShoppingBasket,
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m15 11-1 9"/><path d="m19 11-4-7"/><path d="M2 11h20"/><path d="m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4"/><path d="m9 11 1 9"/><path d="m5 11 4-7"/></svg>',
  },
  {
    key: 'Pharmacy',
    label: 'Pharmacy',
    shortLabel: 'Pharmacy',
    color: '#dc2626',
    bgClass: 'bg-red-600',
    softBg: 'bg-red-50 text-red-800 border-red-200',
    icon: Pill,
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/></svg>',
  },
  {
    key: 'Restaurant',
    label: 'Restaurant',
    shortLabel: 'Restaurant',
    color: '#ea580c',
    bgClass: 'bg-orange-600',
    softBg: 'bg-orange-50 text-orange-800 border-orange-200',
    icon: Utensils,
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>',
  },
  {
    key: 'Gym',
    label: 'Gym',
    shortLabel: 'Gym',
    color: '#4f46e5',
    bgClass: 'bg-indigo-600',
    softBg: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    icon: Dumbbell,
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m6.5 6.5 11 11"/><path d="m21 21-1-1"/><path d="m3 3 1 1"/><path d="m18 22 4-4"/><path d="m2 6 4-4"/><path d="m3 10 7-7"/><path d="m14 21 7-7"/></svg>',
  },
  {
    key: 'Laundry',
    label: 'Laundry',
    shortLabel: 'Laundry',
    color: '#0284c7',
    bgClass: 'bg-sky-600',
    softBg: 'bg-sky-50 text-sky-800 border-sky-200',
    icon: Shirt,
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>',
  },
  {
    key: 'Stationery',
    label: 'Stationery',
    shortLabel: 'Stationery',
    color: '#7c3aed',
    bgClass: 'bg-violet-600',
    softBg: 'bg-violet-50 text-violet-800 border-violet-200',
    icon: BookOpen,
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
  },
  {
    key: 'Salon',
    label: 'Salon',
    shortLabel: 'Salon',
    color: '#db2777',
    bgClass: 'bg-pink-600',
    softBg: 'bg-pink-50 text-pink-800 border-pink-200',
    icon: Scissors,
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>',
  },
  {
    key: 'ATM',
    label: 'ATM',
    shortLabel: 'ATM',
    color: '#0f766e',
    bgClass: 'bg-teal-700',
    softBg: 'bg-teal-50 text-teal-800 border-teal-200',
    icon: Landmark,
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="22" x2="21" y2="22"/><line x1="6" y1="18" x2="6" y2="11"/><line x1="10" y1="18" x2="10" y2="11"/><line x1="14" y1="18" x2="14" y2="11"/><line x1="18" y1="18" x2="18" y2="11"/><polygon points="12 2 20 7 4 7"/></svg>',
  },
  {
    key: 'Other',
    label: 'Other',
    shortLabel: 'Other',
    color: '#475569',
    bgClass: 'bg-slate-600',
    softBg: 'bg-slate-100 text-slate-800 border-slate-300',
    icon: MapPin,
    svg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
  },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]));

export function getCategoryMeta(key) {
  return CATEGORY_MAP[key] || CATEGORY_MAP.Other;
}

export const REPORT_REASONS = ['Spam', 'Inappropriate', 'Duplicate', 'Wrong location', 'Other'];
