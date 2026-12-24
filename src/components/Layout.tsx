import React, { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Home,
  CarFront,
  BarChart2,
  Wrench,
  Clock,
  TrendingUp,
  Database,
  FileText,
  Bell,
  Menu,
  X,
  FlaskConical,
  ChevronDown,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

const TachkhisLogo: React.FC<{ isDark: boolean }> = ({ isDark }) => (
  <div className="flex items-center gap-2 select-none">
    <svg width="108" height="36" viewBox="0 0 140 46" fill="none" xmlns="http://www.w3.org/2000/svg" className="shrink-0">
      <path
        d="M6 27C10 22 18 18 28 17C38 9 54 6 70 7C85 8 98 13 108 18C118 19 126 22 131 27"
        stroke={isDark ? '#e2e8f0' : '#181f3d'}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M27 17C38 12.5 52 10.5 68 11C82 11.5 93 14.5 102 18"
        stroke={isDark ? '#38bdf8' : '#2a3563'}
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.7"
      />
      <path
        d="M15 27H32"
        stroke={isDark ? '#e2e8f0' : '#181f3d'}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <text
        x="42"
        y="37"
        fill={isDark ? '#f8fafc' : '#111834'}
        fontFamily="Inter, system-ui, sans-serif"
        fontWeight="700"
        fontSize="19"
        letterSpacing="-0.4"
      >
        Tachkhis
      </text>
    </svg>
  </div>
);

export const Layout: React.FC = () => {
  const { theme, t } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const location = useLocation();
  const isExplorer = location.pathname.startsWith('/explorer');

  const navGroups = [
    [
      { to: '/', label: 'Accidents', icon: Home, end: true },
      { to: '/explorer', label: 'Explorateur 3D', icon: CarFront },
      { to: '/diagnostics', label: 'Diagnostics', icon: Wrench },
      { to: '/history', label: 'Historique', icon: Clock },
    ],
    [
      { to: '/fleet', label: 'Flotte', icon: BarChart2 },
      { to: '/analysis', label: 'Analyse', icon: TrendingUp },
    ],
    [
      { to: '/sources', label: 'Sources', icon: Database },
      { to: '/reports', label: 'Rapports', icon: FileText },
    ],
  ];
  const navItems = navGroups.flat();

  return (
    <div className="min-h-screen flex flex-col frost-app-bg text-[#111834] dark:text-slate-100 transition-colors duration-200 relative overflow-x-clip">
      {/* Subtle Top Horizontal Pill Navigation Bar */}
      <header className="sticky top-0 z-40 px-4 lg:px-6 pt-2 pb-1.5">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-3">
          {/* Left: Brand Logo */}
          <NavLink to="/" className="shrink-0 focus:outline-none">
            <TachkhisLogo isDark={theme === 'dark'} />
          </NavLink>

          {/* Center: Grouped Horizontal Navigation Pills */}
          <nav
            aria-label="Primary navigation"
            className="hidden xl:flex items-center gap-1 p-1 rounded-full frost-pill"
          >
            {navGroups.map((group, gIdx) => (
              <React.Fragment key={gIdx}>
                {gIdx > 0 && <span className="h-4 w-px bg-[#cfd8eb] mx-0.5" aria-hidden="true" />}
                {group.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                        `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium transition-all duration-150 whitespace-nowrap ${
                          isActive
                            ? 'bg-[#e1e8f7] text-[#111834] font-semibold shadow-sm'
                            : 'text-[#434c6b] hover:bg-white/60 hover:text-[#111834]'
                        }`
                      }
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </React.Fragment>
            ))}
          </nav>

          {/* Right: Bell + Avatar */}
          <div className="flex items-center gap-2 shrink-0 relative">
            <div className="relative">
              <button
                onClick={() => setBellOpen((o) => !o)}
                className="relative inline-flex items-center justify-center w-9 h-9 rounded-full frost-pill text-[#2b3454] dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors"
                aria-label="Notices"
              >
                <Bell className="w-4 h-4" />
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#EF4444] ring-2 ring-white dark:ring-slate-900" />
              </button>

              {bellOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setBellOpen(false)} />
                  <div className="absolute right-0 mt-2 w-72 p-3.5 rounded-2xl frost-card z-50 text-xs space-y-2">
                    <div className="flex items-start gap-2 text-amber-800 dark:text-amber-300 font-medium">
                      <FlaskConical className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                      <span>{t.fictionalBanner}</span>
                    </div>
                    <div className="flex items-start gap-2 text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                      <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-blue-500" />
                      <span>{t.common.disclaimer}</span>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div
              className="hidden sm:inline-flex items-center gap-1 pl-0.5 pr-2 py-0.5 rounded-full frost-pill cursor-default"
              title={t.teamBadge}
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#353d68] to-[#1e2544] text-white text-xs font-bold flex items-center justify-center shadow-sm">
                M
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#434c6b] dark:text-slate-400" />
            </div>

            <button
              onClick={() => setMobileOpen(true)}
              className="xl:hidden inline-flex items-center justify-center w-9 h-9 rounded-full frost-pill text-[#1e2646] dark:text-slate-200"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 xl:hidden flex justify-end">
          <div className="fixed inset-0 bg-[#111834]/35 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] h-full frost-card p-5 flex flex-col gap-4 z-10">
            <div className="flex items-center justify-between">
              <TachkhisLogo isDark={theme === 'dark'} />
              <button
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-200/60 dark:hover:bg-slate-800"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#212a4f] text-white dark:bg-cyan-500/20 dark:text-cyan-300'
                          : 'text-[#3a4364] dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className={`flex-1 min-w-0 ${isExplorer ? '' : 'pb-3'}`}>
        <Outlet />
      </main>
    </div>
  );
};
