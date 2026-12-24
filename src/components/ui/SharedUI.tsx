import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  eyebrow?: string;
  backTo?: string;
  right?: React.ReactNode;
}> = ({ title, subtitle, eyebrow, backTo, right }) => {
  const navigate = useNavigate();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3.5 min-w-0">
        {backTo && (
          <button
            onClick={() => navigate(backTo)}
            className="w-8 h-8 rounded-full frost-pill flex items-center justify-center text-[#1e2646] dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}
        <div className="min-w-0">
          {eyebrow && (
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#526085] dark:text-cyan-400">
              {eyebrow}
            </div>
          )}
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#111834] dark:text-white leading-tight truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs text-[#4a5678] dark:text-slate-400">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {right && <div className="flex flex-wrap items-center gap-2 shrink-0">{right}</div>}
    </div>
  );
};

export const Pagination: React.FC<{
  page: number;
  totalPages: number;
  onPageChange: (p: number) => void;
  maxButtons?: number;
}> = ({ page, totalPages, onPageChange, maxButtons = 5 }) => {
  const half = Math.floor(maxButtons / 2);
  let start = Math.max(1, page - half);
  const end = Math.min(totalPages, start + maxButtons - 1);
  if (end - start + 1 < maxButtons) {
    start = Math.max(1, end - maxButtons + 1);
  }
  const pages = Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => start + i);

  return (
    <div className="flex items-center gap-1.5">
      <button
        onClick={() => onPageChange(Math.max(1, page - 1))}
        disabled={page === 1}
        className="w-7 h-7 rounded-full bg-[#eef2fa] dark:bg-slate-800 flex items-center justify-center text-[#3c4668] dark:text-slate-300 disabled:opacity-40 hover:bg-[#e1e8f7]"
        aria-label="Previous page"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>
      {pages.map((p) => (
        <button
          key={p}
          onClick={() => onPageChange(p)}
          className={`w-7 h-7 rounded-full text-xs font-bold transition-all tabular-nums ${
            p === page
              ? 'bg-[#212a4f] text-white shadow-md dark:bg-cyan-500'
              : 'bg-[#eef2fa] dark:bg-slate-800 text-[#4b5675] dark:text-slate-300 hover:bg-[#e1e8f7]'
          }`}
        >
          {p}
        </button>
      ))}
      <button
        onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        disabled={page === totalPages}
        className="w-7 h-7 rounded-full bg-[#eef2fa] dark:bg-slate-800 flex items-center justify-center text-[#3c4668] dark:text-slate-300 disabled:opacity-40 hover:bg-[#e1e8f7]"
        aria-label="Next page"
      >
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

export const Sparkline: React.FC<{ color: string; path: string; id: string }> = ({ color, path, id }) => (
  <svg viewBox="0 0 110 42" className="w-24 h-10 shrink-0 opacity-90" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={color} stopOpacity="0.22" />
        <stop offset="100%" stopColor={color} stopOpacity="0" />
      </linearGradient>
    </defs>
    <path d={`${path} L108 42 L2 42 Z`} fill={`url(#${id})`} />
    <path d={path} stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const CarThumb: React.FC<{ hasIssue: boolean; vehicleType?: string }> = ({
  hasIssue,
  vehicleType = 'Hatchback',
}) => {
  const kind = vehicleType.toLowerCase();

  return (
    <div
      className={`w-11 h-7 rounded-lg flex items-center justify-center shrink-0 border overflow-hidden ${
        hasIssue
          ? 'bg-gradient-to-br from-[#dce4f5] via-[#eef2fa] to-[#f8dbe0] border-[#e7d4dc]'
          : 'bg-gradient-to-br from-[#dfe7f6] via-[#f2f5fb] to-[#e4ecf8] border-[#d9e2f2]'
      }`}
      title={vehicleType}
    >
      {kind === 'suv' ? (
        /* SUV: taller stance, roof rails, boxy rear */
        <svg viewBox="0 0 64 32" className="w-9 h-5" fill="none">
          <path d="M18 7H40" stroke="#526085" strokeWidth="1.2" strokeLinecap="round" />
          <path
            d="M8 22L10 11C11 9 14 8 18 8H39C43 8 46 10 49 14L57 16.5C58.5 17.5 59 19.5 59 22H8Z"
            fill="#2c3759"
            fillOpacity="0.88"
          />
          <path d="M13 13.5L15 10H27V13.5H13ZM29 13.5V10H38L44 13.5H29Z" fill="#dbeafe" fillOpacity="0.9" />
          <circle cx="18" cy="22.5" r="4.8" fill="#141b34" />
          <circle cx="18" cy="22.5" r="2.2" fill="#cbd5e1" />
          <circle cx="46" cy="22.5" r="4.8" fill="#141b34" />
          <circle cx="46" cy="22.5" r="2.2" fill="#cbd5e1" />
          {hasIssue && <circle cx="46" cy="14" r="3" fill="#EF4444" fillOpacity="0.9" />}
        </svg>
      ) : kind === 'sedan' ? (
        /* Sedan: classic three-box profile with distinct trunk */
        <svg viewBox="0 0 64 30" className="w-9 h-5" fill="none">
          <path
            d="M6 21L8 15.5C9 14 12 13.5 16 13.5L22 8.5H39L47 13.5L56 15.5C58 16.2 59 18 59 21H6Z"
            fill="#364266"
            fillOpacity="0.86"
          />
          <path d="M19 13.5L23.5 10H37.5L44 13.5H19Z" fill="#dbeafe" fillOpacity="0.9" />
          <circle cx="17" cy="21" r="4" fill="#18203b" />
          <circle cx="17" cy="21" r="1.9" fill="#cbd5e1" />
          <circle cx="47" cy="21" r="4" fill="#18203b" />
          <circle cx="47" cy="21" r="1.9" fill="#cbd5e1" />
          {hasIssue && <circle cx="47" cy="14" r="2.9" fill="#EF4444" fillOpacity="0.9" />}
        </svg>
      ) : kind === 'van' ? (
        /* Van: tall boxy utility silhouette (Kangoo / Partner / Dokker) */
        <svg viewBox="0 0 64 32" className="w-9 h-5" fill="none">
          <path
            d="M8 22V10C8 8.5 9.5 7.5 11.5 7.5H39C42.5 7.5 45.5 9.5 48 13.5L56 16C58 16.8 59 18.5 59 22H8Z"
            fill="#3b4970"
            fillOpacity="0.86"
          />
          <path d="M11 13.5V9.8H26V13.5H11ZM29 13.5V9.8H38.5L44 13.5H29Z" fill="#dbeafe" fillOpacity="0.9" />
          <circle cx="18" cy="22" r="4.3" fill="#18203b" />
          <circle cx="18" cy="22" r="2" fill="#cbd5e1" />
          <circle cx="47" cy="22" r="4.3" fill="#18203b" />
          <circle cx="47" cy="22" r="2" fill="#cbd5e1" />
          {hasIssue && <circle cx="47" cy="14" r="3" fill="#EF4444" fillOpacity="0.9" />}
        </svg>
      ) : (
        /* Hatchback: compact sloped rear hatch */
        <svg viewBox="0 0 64 30" className="w-9 h-5" fill="none">
          <path
            d="M10 21L13 12.5C15 9.5 18.5 8 24 8H38C43 8 47 10 50.5 14L56.5 16.8C58 17.8 58.5 19.5 58.5 21H10Z"
            fill="#3b4668"
            fillOpacity="0.84"
          />
          <path d="M17 13L21 9.8H36.5L43 13H17Z" fill="#dbeafe" fillOpacity="0.88" />
          <circle cx="19" cy="21" r="4.1" fill="#18203b" />
          <circle cx="19" cy="21" r="1.9" fill="#cbd5e1" />
          <circle cx="46" cy="21" r="4.1" fill="#18203b" />
          <circle cx="46" cy="21" r="1.9" fill="#cbd5e1" />
          {hasIssue && <circle cx="46" cy="14" r="2.9" fill="#EF4444" fillOpacity="0.9" />}
        </svg>
      )}
    </div>
  );
};
