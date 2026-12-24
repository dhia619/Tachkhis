import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  Database,
  FileSpreadsheet,
  FileText,
  Info,
  Layers,
  MoreHorizontal,
  RefreshCw,
  Search,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { apiGet } from '../lib/api';
import { Reliability } from '../types';
import { useApp } from '../context/AppContext';
import { ReliabilityBadge } from '../components/StatusBadge';

interface SourceEntry {
  id: string;
  source_table: string;
  item: string;
  vehicle_id: string;
  origin: string;
  date: string;
  reliability: Reliability;
}

interface SourcesResponse {
  summary: {
    total: number;
    byOrigin: Record<string, number>;
    byReliability: Record<string, number>;
  };
  total: number;
  items: SourceEntry[];
}

const PAGE_SIZE = 4;

export const DataSourcesPage: React.FC = () => {
  const { t, lang } = useApp();
  const isFr = lang === 'fr';
  const navigate = useNavigate();

  const [data, setData] = useState<SourcesResponse | null>(null);
  const [origin, setOrigin] = useState('');
  const [reliability, setReliability] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [syncNonce, setSyncNonce] = useState(0);

  useEffect(() => {
    setLoading(true);
    apiGet<SourcesResponse>('/sources', { origin, reliability, search })
      .then((res) => {
        setData(res);
        setPage(1);
      })
      .finally(() => setLoading(false));
  }, [origin, reliability, search, syncNonce]);

  const originCards = [
    {
      key: 'inspection report',
      title: isFr ? 'Rapports d’inspection' : 'Inspection Reports',
      icon: FileText,
      sub: isFr ? 'Enregistrements' : 'Records',
      date: 'SQLite · inspection_report',
    },
    {
      key: 'OBD-II reading',
      title: isFr ? 'Lectures OBD-II' : 'OBD-II Readings',
      icon: Cpu,
      sub: isFr ? 'Mesures ECU' : 'ECU Readings',
      date: 'SQLite · obd_ii_reading',
    },
    {
      key: 'maintenance record',
      title: isFr ? 'Carnets d’entretien' : 'Maintenance Logs',
      icon: Wrench,
      sub: isFr ? 'Interventions' : 'Entries',
      date: 'SQLite · maintenance_record',
    },
    {
      key: 'manual entry',
      title: isFr ? 'Saisies manuelles' : 'Manual Entries',
      icon: Database,
      sub: isFr ? 'Dossiers' : 'Cases',
      date: 'SQLite · manual_entry',
    },
  ];

  const quality = useMemo(() => {
    const total = Math.max(1, data?.summary.total || 0);
    const measured = data?.summary.byReliability.measured || 0;
    const declared = data?.summary.byReliability.declared || 0;
    const estimated = data?.summary.byReliability.estimated || 0;
    const mPct = Number(((measured / total) * 100).toFixed(1));
    const dPct = Number(((declared / total) * 100).toFixed(1));
    const ePct = Number(((estimated / total) * 100).toFixed(1));
    const score = Number((((measured + declared) / total) * 100).toFixed(1));
    return { total, mPct, dPct, ePct, score };
  }, [data]);

  const totalPages = Math.max(1, Math.ceil((data?.items.length || 0) / PAGE_SIZE));
  const pagedItems = useMemo(
    () => (data?.items || []).slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [data, page]
  );

  const ringData = [
    { name: 'Measured', value: quality.mPct, color: '#22C55E' },
    { name: 'Declared', value: quality.dPct, color: '#3B66D8' },
    { name: 'Estimated', value: Math.max(0.5, quality.ePct), color: '#F59E0B' },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-2 pb-4 space-y-3">
      {/* === HEADER === */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/')}
            className="w-8 h-8 rounded-full frost-pill flex items-center justify-center text-[#1e2646] dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#111834] dark:text-white leading-tight">
              {isFr ? 'Sources de Données' : 'Data Sources'}
            </h1>
            <p className="text-xs text-[#4a5678] dark:text-slate-400">
              {t.sourcesPage.subtitle}
            </p>
          </div>
        </div>

        <button
          onClick={() => setSyncNonce((n) => n + 1)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full frost-pill text-xs font-semibold text-[#1b2342] dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{isFr ? 'Synchroniser tout' : 'Sync all'}</span>
        </button>
      </div>

      {/* === SEARCH & CATEGORY PILLS === */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px] max-w-xs">
          <Search className="w-4 h-4 text-[#526085] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isFr ? 'Rechercher une source...' : 'Search a source...'}
            className="w-full pl-10 pr-4 py-2 rounded-full frost-pill text-xs text-[#111834] dark:text-white placeholder:text-[#7c88a8] focus:outline-none"
          />
        </div>

        <button
          onClick={() => setOrigin('')}
          className={`px-4 py-2 rounded-full text-xs font-semibold transition-all ${
            origin === '' ? 'navy-btn' : 'frost-pill text-[#3c4668] dark:text-slate-300 hover:bg-white'
          }`}
        >
          {t.common.all}
        </button>
        {originCards.map((c) => (
          <button
            key={c.key}
            onClick={() => setOrigin(origin === c.key ? '' : c.key)}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition-all ${
              origin === c.key ? 'navy-btn' : 'frost-pill text-[#3c4668] dark:text-slate-300 hover:bg-white'
            }`}
          >
            {c.title}
          </button>
        ))}
      </div>

      {/* === MIDDLE ROW: 4 SOURCE CARDS (9) + ÉTAT GLOBAL (3) === */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {originCards.map((card) => {
            const Icon = card.icon;
            const count = data?.summary.byOrigin[card.key] ?? 0;
            const isSelected = origin === card.key;
            return (
              <div
                key={card.key}
                onClick={() => setOrigin(isSelected ? '' : card.key)}
                className={`rounded-[22px] frost-card p-4 flex flex-col justify-between gap-3 cursor-pointer transition-all hover:-translate-y-0.5 ${
                  isSelected ? 'ring-2 ring-[#2e5ad8]' : ''
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#E5EEFF] dark:bg-blue-500/20 text-[#2E5AD8] dark:text-sky-300 flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="text-[13px] font-bold text-[#111834] dark:text-white leading-snug">
                        {card.title}
                      </h3>
                    </div>
                    <MoreHorizontal className="w-4 h-4 text-[#7c88a8] shrink-0" />
                  </div>

                  <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#1D8C57] dark:text-emerald-400">
                    <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
                    <span>{isFr ? 'Connectée' : 'Connected'}</span>
                  </div>

                  <div className="text-[11px] text-[#6a7697] dark:text-slate-400">
                    {isFr ? 'Dernière sync.' : 'Last sync'}: {card.date}
                  </div>
                </div>

                <div className="rounded-xl bg-[#eef2fa]/90 dark:bg-slate-800/80 px-3 py-2.5 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-white/90 dark:bg-slate-900 flex items-center justify-center text-[#1e2646] dark:text-cyan-400 shrink-0 shadow-sm">
                    <FileSpreadsheet className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-base font-extrabold text-[#111834] dark:text-white tabular-nums leading-none">
                      {count.toLocaleString('fr-FR')}
                    </div>
                    <div className="text-[10.5px] text-[#5c6887] dark:text-slate-400 mt-0.5">{card.sub}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: État Global */}
        <div className="lg:col-span-3 rounded-[22px] frost-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center gap-2 text-[15px] font-bold text-[#111834] dark:text-white">
            <Activity className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
            <span>{isFr ? 'État Global' : 'Global Status'}</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-[#22C55E] text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-500/25">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="text-xs font-bold text-[#111834] dark:text-white leading-snug">
              {isFr ? 'Toutes les sources sont opérationnelles' : 'All sources are operational'}
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[#e6ecf6] dark:border-slate-800 text-xs">
            <div className="flex items-center gap-2.5 text-[#2c3556] dark:text-slate-300">
              <Layers className="w-4 h-4 text-[#3b4668] dark:text-cyan-400" />
              <span className="font-bold text-[#111834] dark:text-white">4</span>
              <span>{isFr ? 'Sources actives' : 'Active sources'}</span>
            </div>
            <div className="flex items-center gap-2.5 text-[#2c3556] dark:text-slate-300">
              <AlertTriangle className="w-4 h-4 text-[#3b4668] dark:text-amber-400" />
              <span className="font-bold text-[#111834] dark:text-white">0</span>
              <span>{isFr ? 'Erreurs' : 'Errors'}</span>
            </div>
            <div className="flex items-center gap-2.5 text-[#2c3556] dark:text-slate-300">
              <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
              <span className="font-bold text-[#111834] dark:text-white tabular-nums">{quality.score}%</span>
              <span>{isFr ? 'Mesurées / déclarées' : 'Measured / declared'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* === BOTTOM ROW: SYNCHRONISATIONS / PROVENANCE TABLE (7) + QUALITÉ DES DONNÉES (5) === */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Provenance Table */}
        <div className="lg:col-span-7 rounded-[24px] frost-card overflow-hidden flex flex-col justify-between">
          <div>
            <div className="px-5 py-3.5 border-b border-[#e6ecf6] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
                <h2 className="text-[15.5px] font-bold text-[#111834] dark:text-white">
                  {isFr ? 'Traçabilité & Provenance' : 'Provenance & Sync Log'}
                </h2>
              </div>

              <select
                value={reliability}
                onChange={(e) => setReliability(e.target.value)}
                aria-label={t.sourcesPage.filterReliability}
                className="px-3 py-1 rounded-full frost-pill text-xs font-semibold text-[#1b2342] dark:text-slate-200 focus:outline-none"
              >
                <option value="">{t.sourcesPage.filterReliability}: {t.common.all}</option>
                {(['measured', 'declared', 'estimated'] as Reliability[]).map((r) => (
                  <option key={r} value={r}>{t.reliability[r]}</option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12.5px]">
                <thead className="text-[11px] font-semibold text-[#6a7697] dark:text-slate-400 border-b border-[#eaf0f8] dark:border-slate-800/80">
                  <tr>
                    <th className="py-2.5 pl-5 pr-3">{t.sourcesPage.colOrigin}</th>
                    <th className="py-2.5 px-3">{t.sourcesPage.colItem}</th>
                    <th className="py-2.5 px-3">{t.sourcesPage.colDate}</th>
                    <th className="py-2.5 pl-3 pr-5">{t.sourcesPage.colReliability}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ecf0f8] dark:divide-slate-800/70">
                  {loading ? (
                    <tr><td colSpan={4} className="py-8 text-center text-[#6a7697]">{t.common.loading}</td></tr>
                  ) : pagedItems.map((item) => (
                    <tr key={`${item.source_table}-${item.id}`} className="hover:bg-white/70 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="py-2.5 pl-5 pr-3 font-semibold text-[#111834] dark:text-white whitespace-nowrap">
                        {t.origins[item.origin] || item.origin}
                        <div className="text-[10px] font-mono font-normal text-[#6a7697]">{item.source_table}</div>
                      </td>
                      <td className="py-2.5 px-3 text-[#2c3556] dark:text-slate-200 max-w-[240px] truncate">
                        {item.item}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[#4b5675] dark:text-slate-400 whitespace-nowrap">
                        {item.date}
                      </td>
                      <td className="py-2.5 pl-3 pr-5 whitespace-nowrap">
                        <ReliabilityBadge reliability={item.reliability} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="px-5 py-3 border-t border-[#eaf0f8] dark:border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-[11px] text-[#5c6887] dark:text-slate-400 tabular-nums">
              {data?.summary.total.toLocaleString('fr-FR') ?? 0} {isFr ? 'enregistrements tracés' : 'tracked records'}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="w-7 h-7 rounded-full bg-[#eef2fa] dark:bg-slate-800 flex items-center justify-center disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 font-mono font-semibold tabular-nums">{page} / {totalPages}</span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="w-7 h-7 rounded-full bg-[#eef2fa] dark:bg-slate-800 flex items-center justify-center disabled:opacity-40"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Qualité des Données */}
        <div className="lg:col-span-5 rounded-[24px] frost-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[15.5px] font-bold text-[#111834] dark:text-white">
              <Database className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
              <span>{isFr ? 'Qualité des Données' : 'Data Quality'}</span>
            </div>
            <span className="px-3 py-1 rounded-full frost-pill text-[11px] font-semibold text-[#465273] dark:text-slate-300">
              {isFr ? '6 tables SQLite' : '6 SQLite tables'}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5">
            <div className="relative w-36 h-36 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={ringData} dataKey="value" innerRadius={48} outerRadius={64} startAngle={90} endAngle={-270} stroke="none">
                    {ringData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-extrabold text-[#111834] dark:text-white tabular-nums leading-none">
                  {quality.score}%
                </span>
                <span className="text-[10.5px] text-[#5c6887] dark:text-slate-400 mt-1">
                  {isFr ? 'Score global' : 'Global score'}
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2.5 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-[#2c3556] dark:text-slate-200 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]" />
                  {t.reliability.measured}
                </span>
                <span className="font-bold text-[#111834] dark:text-white tabular-nums">{quality.mPct}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-[#2c3556] dark:text-slate-200 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#3B66D8]" />
                  {t.reliability.declared}
                </span>
                <span className="font-bold text-[#111834] dark:text-white tabular-nums">{quality.dPct}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-[#2c3556] dark:text-slate-200 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
                  {t.reliability.estimated}
                </span>
                <span className="font-bold text-[#111834] dark:text-white tabular-nums">{quality.ePct}%</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#eef2fa]/90 dark:bg-slate-800/70 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-[#2c3556] dark:text-slate-300">
            <span className="inline-flex items-center gap-2">
              <Info className="w-4 h-4 text-[#3B66D8] dark:text-cyan-400 shrink-0" />
              <span>
                {isFr
                  ? 'Traçabilité complète sur données fictives.'
                  : 'Full provenance tracked across fictional data.'}
              </span>
            </span>
            <TrendingUp className="w-4 h-4 text-[#3B66D8] dark:text-cyan-400 shrink-0" />
          </div>
        </div>
      </div>
    </div>
  );
};
