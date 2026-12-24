import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  AlertCircle,
  Calendar,
  Car,
  ChevronRight,
  Download,
  Filter,
  Info,
  ListFilter,
  Search,
  ChevronDown,
  RotateCcw,
} from 'lucide-react';
import { apiGet, getCsvExportUrl } from '../lib/api';
import { Accident, Vehicle } from '../types';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/StatusBadge';
import { CarThumb, Pagination, Sparkline } from '../components/ui/SharedUI';

const PAGE_SIZE = 5;

export const AccidentsPage: React.FC = () => {
  const { t, lang } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'accidents' | 'vehicles'>('accidents');
  const [accidents, setAccidents] = useState<Accident[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [makes, setMakes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('');
  const [make, setMake] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [hasCritical, setHasCritical] = useState(false);
  const [periodOpen, setPeriodOpen] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setLoading(true);
    if (tab === 'accidents') {
      apiGet<{ items: Accident[]; filters: { makes: string[] } }>('/accidents', {
        search,
        severity,
        make,
        dateFrom,
        dateTo,
        hasCritical,
      })
        .then((res) => {
          setAccidents(res.items);
          setMakes(res.filters.makes);
          setPage(1);
        })
        .finally(() => setLoading(false));
    } else {
      apiGet<{ items: Vehicle[] }>('/vehicles', {
        search,
        make,
        state: hasCritical ? 'Poor' : '',
      })
        .then((res) => {
          setVehicles(res.items);
          if (!makes.length) setMakes([...new Set(res.items.map((v) => v.make))].sort());
          setPage(1);
        })
        .finally(() => setLoading(false));
    }
  }, [tab, search, severity, make, dateFrom, dateTo, hasCritical]);

  const resetFilters = () => {
    setSearch('');
    setSeverity('');
    setMake('');
    setDateFrom('');
    setDateTo('');
    setHasCritical(false);
    setPeriodOpen(false);
  };

  const hasActiveFilters = Boolean(search || severity || make || dateFrom || dateTo || hasCritical);

  const activeRows = tab === 'accidents' ? accidents : vehicles;
  const totalPages = Math.max(1, Math.ceil(activeRows.length / PAGE_SIZE));
  const pagedAccidents = useMemo(
    () => accidents.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [accidents, page]
  );
  const pagedVehicles = useMemo(
    () => vehicles.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [vehicles, page]
  );

  // KPI metrics matching the 4 reference cards
  const totalCases = tab === 'accidents' ? accidents.length : vehicles.length;
  const distinctVehicles = tab === 'accidents'
    ? new Set(accidents.map((a) => a.vehicle_id)).size
    : vehicles.length;
  const withAnomalies = tab === 'accidents'
    ? accidents.filter((a) => (a.poor_count || 0) > 0 || (a.moderate_count || 0) > 0).length
    : vehicles.filter((v) => (v.poor_count || 0) > 0 || (v.moderate_count || 0) > 0).length;
  const criticalCases = tab === 'accidents'
    ? accidents.filter((a) => (a.poor_count || 0) > 0).length
    : vehicles.filter((v) => (v.poor_count || 0) > 0).length;

  const isFr = lang === 'fr';

  const kpiCards = [
    {
      value: totalCases,
      label: isFr ? 'Accidents étudiés' : 'Accidents studied',
      delta: isFr ? '↗ Échantillon fictif actif' : '↗ Active fictional sample',
      deltaColor: 'text-[#3B66D8] dark:text-sky-400',
      iconBg: 'bg-[#E5EEFF] dark:bg-blue-500/20 text-[#2E5AD8] dark:text-sky-300',
      tint: 'from-[#ffffff]/90 via-[#f8faff]/80 to-[#e7efff]/75 dark:from-slate-900/90 dark:to-slate-900/70',
      icon: Car,
      sparkColor: '#3B66D8',
      sparkPath: 'M2 34 C16 28, 28 32, 42 20 C56 8, 66 26, 80 18 C92 11, 98 10, 108 8',
    },
    {
      value: distinctVehicles,
      label: isFr ? 'Véhicules concernés' : 'Vehicles involved',
      delta: isFr ? '↗ 17 zones 3D suivies' : '↗ 17 mapped 3D zones',
      deltaColor: 'text-[#1D8C57] dark:text-emerald-400',
      iconBg: 'bg-[#E0F4E8] dark:bg-emerald-500/20 text-[#1D8C57] dark:text-emerald-300',
      tint: 'from-[#ffffff]/90 via-[#f7fbf9]/80 to-[#e3f4ea]/75 dark:from-slate-900/90 dark:to-slate-900/70',
      icon: Car,
      sparkColor: '#2B9D64',
      sparkPath: 'M2 36 C18 32, 30 20, 44 26 C58 32, 68 12, 82 18 C94 22, 100 10, 108 6',
    },
    {
      value: withAnomalies,
      label: isFr ? 'Avec anomalies' : 'With anomalies',
      delta: isFr ? '↗ Modérées & critiques' : '↗ Moderate & critical',
      deltaColor: 'text-[#C86420] dark:text-amber-400',
      iconBg: 'bg-[#FDECE2] dark:bg-amber-500/20 text-[#DF6A22] dark:text-amber-300',
      tint: 'from-[#ffffff]/90 via-[#fff9f5]/80 to-[#fcece3]/75 dark:from-slate-900/90 dark:to-slate-900/70',
      icon: AlertTriangle,
      sparkColor: '#E57A34',
      sparkPath: 'M2 30 C16 32, 26 16, 40 22 C54 28, 66 20, 78 14 C92 7, 98 16, 108 9',
    },
    {
      value: criticalCases,
      label: isFr ? 'Problèmes critiques' : 'Critical issues',
      delta: isFr ? '↗ Zones rouges détectées' : '↗ Red zones detected',
      deltaColor: 'text-[#C93048] dark:text-red-400',
      iconBg: 'bg-[#FCE6EB] dark:bg-red-500/20 text-[#DC354E] dark:text-red-300',
      tint: 'from-[#ffffff]/90 via-[#fff7f9]/80 to-[#fbe6ec]/75 dark:from-slate-900/90 dark:to-slate-900/70',
      icon: AlertCircle,
      sparkColor: '#E1415C',
      sparkPath: 'M2 32 C16 26, 28 34, 42 22 C56 10, 68 24, 82 15 C94 8, 100 12, 108 5',
    },
  ];

  return (
    <div className="relative min-h-[calc(100vh-3.75rem)] overflow-x-clip">
      {/* Atmospheric Hero Wireframe Car (top-right, seamlessly blended) */}
      <div className="pointer-events-none select-none absolute top-0 right-0 w-[56%] max-w-[640px] h-[200px] overflow-hidden z-0 hidden md:block">
        <img
          src="/images/hero-car.jpg"
          alt=""
          className="w-full h-full object-cover object-center hero-car-mask opacity-95 dark:opacity-55 mix-blend-multiply dark:mix-blend-screen"
        />
      </div>

      {/* Atmospheric Misty Road Accent (bottom-right) */}
      <div className="pointer-events-none select-none fixed bottom-0 right-0 w-[300px] h-[170px] overflow-hidden z-0 hidden lg:block">
        <img
          src="/images/road-corner.jpg"
          alt=""
          className="w-full h-full object-cover road-corner-mask opacity-60 dark:opacity-20"
        />
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 max-w-[1440px] mx-auto px-4 lg:px-6 pt-2 pb-3 space-y-3">
        {/* Hero Header */}
        <div className="pt-0.5 max-w-xl">
          <div className="flex items-center gap-3 mb-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#526085] dark:text-cyan-400">
              {isFr ? 'Plateforme d’intelligence véhicule' : 'Vehicle Intelligence Platform'}
            </span>
            <span className="hidden sm:block h-px w-20 bg-[#bcc7de] dark:bg-slate-700" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111834] dark:text-white leading-tight">
            {t.accidentsPage.title}
          </h1>
          <p className="text-xs sm:text-[13px] text-[#465273] dark:text-slate-300 mt-1">
            {isFr
              ? 'Explorez et analysez l’état technique des véhicules avant les accidents'
              : 'Explore and analyze vehicle conditions before accidents'}
          </p>
        </div>

        {/* Floating Pill Filter Bar */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {/* Search Pill */}
          <div className="relative flex-1 min-w-[240px] max-w-lg">
            <Search className="w-4 h-4 text-[#434e70] dark:text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isFr ? 'Rechercher un accident, véhicule...' : 'Search for an accident, vehicle...'}
              className="w-full pl-11 pr-4 py-2.5 rounded-full frost-pill text-xs sm:text-[13px] text-[#111834] dark:text-white placeholder:text-[#7c88a8] dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2e5ad8]/25"
            />
          </div>

          {/* Period Pill (only on accidents tab) */}
          {tab === 'accidents' && (
            <div className="relative">
              <button
                onClick={() => setPeriodOpen((o) => !o)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full frost-pill text-xs sm:text-[13px] font-medium text-[#1b2342] dark:text-slate-200 hover:bg-white/90 dark:hover:bg-slate-800 transition-colors"
              >
                <Calendar className="w-3.5 h-3.5 text-[#344068] dark:text-slate-400" />
                <span>{dateFrom || dateTo ? `${dateFrom || '…'} → ${dateTo || '…'}` : (isFr ? 'Période' : 'Period')}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#6b7796]" />
              </button>
              {periodOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setPeriodOpen(false)} />
                  <div className="absolute left-0 mt-2 p-3.5 rounded-2xl frost-card z-30 w-64 space-y-2.5">
                    <label className="block text-[11px] font-semibold text-slate-500">
                      {t.accidentsPage.dateFrom}
                      <input
                        type="date"
                        value={dateFrom}
                        onChange={(e) => setDateFrom(e.target.value)}
                        className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      />
                    </label>
                    <label className="block text-[11px] font-semibold text-slate-500">
                      {t.accidentsPage.dateTo}
                      <input
                        type="date"
                        value={dateTo}
                        onChange={(e) => setDateTo(e.target.value)}
                        className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      />
                    </label>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Severity Pill */}
          {tab === 'accidents' && (
            <div className="relative inline-flex items-center">
              <AlertTriangle className="w-3.5 h-3.5 text-[#344068] dark:text-slate-400 absolute left-3.5 pointer-events-none" />
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                aria-label={t.accidentsPage.filterSeverity}
                className="appearance-none pl-9 pr-8 py-2.5 rounded-full frost-pill text-xs sm:text-[13px] font-medium text-[#1b2342] dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="">{t.accidentsPage.filterSeverity}</option>
                {(['Minor', 'Moderate', 'Severe', 'Fatal'] as const).map((s) => (
                  <option key={s} value={s}>{t.severity[s]}</option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#6b7796] absolute right-3 pointer-events-none" />
            </div>
          )}

          {/* Brand / Make Pill */}
          <div className="relative inline-flex items-center">
            <Car className="w-3.5 h-3.5 text-[#344068] dark:text-slate-400 absolute left-3.5 pointer-events-none" />
            <select
              value={make}
              onChange={(e) => setMake(e.target.value)}
              aria-label={t.accidentsPage.filterMake}
              className="appearance-none pl-9 pr-8 py-2.5 rounded-full frost-pill text-xs sm:text-[13px] font-medium text-[#1b2342] dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="">{isFr ? 'Marque' : 'Brand'}</option>
              {makes.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#6b7796] absolute right-3 pointer-events-none" />
          </div>

          {/* Primary Navy Filter / Critical Toggle Pill */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={() => setHasCritical((v) => !v)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-[13px] font-semibold transition-all ${
                hasCritical
                  ? 'bg-[#DC354E] text-white shadow-lg shadow-red-500/25'
                  : 'navy-btn'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>{hasCritical ? (isFr ? 'Critiques actifs' : 'Critical only') : (isFr ? 'Filtrer' : 'Filter')}</span>
            </button>
            {hasActiveFilters && (
              <button
                onClick={resetFilters}
                className="inline-flex items-center justify-center w-9 h-9 rounded-full frost-pill text-[#434e70] hover:text-[#111834] transition-colors"
                title={t.common.reset}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* 4 Pastel Glass KPI Cards with Sparkline Waves */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {kpiCards.map((k, idx) => {
            const Icon = k.icon;
            return (
              <div
                key={idx}
                className={`rounded-2xl p-3 bg-gradient-to-br ${k.tint} border border-white/90 dark:border-slate-800 shadow-[0_10px_28px_-14px_rgba(24,39,88,0.16)] backdrop-blur-md flex items-center gap-3 transition-transform duration-150 hover:-translate-y-0.5`}
              >
                <div className={`w-10 h-10 rounded-xl ${k.iconBg} flex items-center justify-center shrink-0`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-2xl font-extrabold tracking-tight text-[#111834] dark:text-white leading-none tabular-nums">
                    {k.value}
                  </div>
                  <div className="text-xs font-medium text-[#2c3556] dark:text-slate-300 mt-0.5 truncate">
                    {k.label}
                  </div>
                  <div className={`text-[10px] font-semibold truncate ${k.deltaColor}`}>
                    {k.delta}
                  </div>
                </div>
                <Sparkline color={k.sparkColor} path={k.sparkPath} id={`spark-${idx}`} />
              </div>
            );
          })}
        </div>

        {/* Bottom Area: Frosted Accident List Card + Right Tagline */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-end gap-6">
          {/* Accident List Card */}
          <div className="flex-1 min-w-0 max-w-[1060px] rounded-[24px] frost-card overflow-hidden">
            {/* Card Header */}
            <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#e5ebf6] dark:border-slate-800">
              <div className="flex items-center gap-3">
                <ListFilter className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
                <h2 className="text-[15px] font-bold text-[#111834] dark:text-white">
                  {tab === 'accidents'
                    ? (isFr ? 'Liste des accidents' : 'Accident List')
                    : (isFr ? 'Tous les véhicules' : 'Vehicle List')}
                </h2>
                <div className="inline-flex p-0.5 rounded-full bg-[#e8eef8] dark:bg-slate-800 ml-1">
                  <button
                    onClick={() => setTab('accidents')}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all ${
                      tab === 'accidents'
                        ? 'bg-white dark:bg-slate-700 text-[#111834] dark:text-white shadow-sm'
                        : 'text-[#5b6787] dark:text-slate-400'
                    }`}
                  >
                    {isFr ? 'Accidents' : 'Accidents'}
                  </button>
                  <button
                    onClick={() => setTab('vehicles')}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all ${
                      tab === 'vehicles'
                        ? 'bg-white dark:bg-slate-700 text-[#111834] dark:text-white shadow-sm'
                        : 'text-[#5b6787] dark:text-slate-400'
                    }`}
                  >
                    {isFr ? 'Véhicules' : 'Vehicles'}
                  </button>
                </div>
              </div>

              <a
                href={getCsvExportUrl(tab === 'accidents' ? 'accidents' : 'vehicles')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#eef2fa] dark:bg-slate-800 hover:bg-[#e1e8f7] dark:hover:bg-slate-700 text-[12px] font-semibold text-[#1b2342] dark:text-slate-200 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isFr ? 'Exporter' : 'Export'}</span>
              </a>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              {tab === 'accidents' ? (
                <table className="w-full text-left text-[13px]">
                  <thead className="text-[11.5px] font-semibold text-[#6a7697] dark:text-slate-400 border-b border-[#eaf0f8] dark:border-slate-800/80">
                    <tr>
                      <th className="py-3 pl-5 pr-2 w-16"></th>
                      <th className="py-3 px-3">{isFr ? 'Référence' : 'Reference'}</th>
                      <th className="py-3 px-3">{isFr ? 'Date' : 'Date'}</th>
                      <th className="py-3 px-3">{isFr ? 'Lieu' : 'Location'}</th>
                      <th className="py-3 px-3">{isFr ? 'Véhicule' : 'Vehicle'}</th>
                      <th className="py-3 px-3 text-center">{isFr ? 'Anomalies' : 'Anomalies'}</th>
                      <th className="py-3 px-3">{isFr ? 'Statut' : 'Status'}</th>
                      <th className="py-3 pl-2 pr-5 text-right">{isFr ? 'Actions' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ecf0f8] dark:divide-slate-800/70">
                    {loading ? (
                      <tr><td colSpan={8} className="py-10 text-center text-[#6a7697]">{t.common.loading}</td></tr>
                    ) : pagedAccidents.length === 0 ? (
                      <tr><td colSpan={8} className="py-10 text-center text-[#6a7697]">{t.common.noResults}</td></tr>
                    ) : (
                      pagedAccidents.map((a) => {
                        const redCount = a.poor_count || 0;
                        const needsReview = redCount > 0;
                        return (
                          <tr
                            key={a.accident_id}
                            onClick={() => navigate(`/explorer?vehicle=${a.vehicle_id}`)}
                            className="cursor-pointer hover:bg-white/70 dark:hover:bg-slate-800/50 transition-colors group"
                          >
                            <td className="py-2.5 pl-5 pr-2">
                              <CarThumb hasIssue={needsReview} vehicleType={a.vehicle_type} />
                            </td>
                            <td className="py-2.5 px-3 font-bold text-[#141b38] dark:text-white whitespace-nowrap tabular-nums">
                              {a.reference}
                            </td>
                            <td className="py-2.5 px-3 text-[#4b5675] dark:text-slate-300 whitespace-nowrap tabular-nums">
                              {a.date.split('-').reverse().join('/')}
                            </td>
                            <td className="py-2.5 px-3 text-[#2d3657] dark:text-slate-200 max-w-[190px] truncate">
                              {a.location.split('—')[0].trim()}
                            </td>
                            <td className="py-2.5 px-3 text-[#20294a] dark:text-slate-100 whitespace-nowrap font-medium">
                              {a.make} {a.model} <span className="text-[#6a7697] font-normal">({a.year})</span>
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`inline-flex items-center justify-center min-w-[28px] h-7 px-2 rounded-full text-xs font-bold tabular-nums ${
                                  redCount > 0
                                    ? 'bg-[#FCE4EA] text-[#D12C45] dark:bg-red-500/20 dark:text-red-300'
                                    : 'bg-[#EEF2F9] text-[#5c6887] dark:bg-slate-800 dark:text-slate-400'
                                }`}
                              >
                                {redCount}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              {needsReview ? (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FDEBEF] dark:bg-red-500/15 text-[#C92E47] dark:text-red-300 text-[11.5px] font-semibold">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#E13A55]" />
                                  {isFr ? 'À analyser' : 'To review'}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E3F5EA] dark:bg-emerald-500/15 text-[#1B7E4E] dark:text-emerald-300 text-[11.5px] font-semibold">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#22A366]" />
                                  {isFr ? 'Traité' : 'Cleared'}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 pl-2 pr-5 text-right">
                              <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#edf2fa] dark:bg-slate-800 text-[#2b3454] dark:text-slate-300 group-hover:bg-[#212a4f] group-hover:text-white dark:group-hover:bg-cyan-500 transition-colors">
                                <ChevronRight className="w-4 h-4" />
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left text-[13px]">
                  <thead className="text-[11.5px] font-semibold text-[#6a7697] dark:text-slate-400 border-b border-[#eaf0f8] dark:border-slate-800/80">
                    <tr>
                      <th className="py-3 pl-5 pr-2 w-16"></th>
                      <th className="py-3 px-3">ID</th>
                      <th className="py-3 px-3">{isFr ? 'Véhicule' : 'Vehicle'}</th>
                      <th className="py-3 px-3">{isFr ? 'Kilométrage' : 'Mileage'}</th>
                      <th className="py-3 px-3 text-center">{isFr ? 'Anomalies' : 'Red parts'}</th>
                      <th className="py-3 px-3">{isFr ? 'État' : 'State'}</th>
                      <th className="py-3 pl-2 pr-5 text-right">{isFr ? 'Actions' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ecf0f8] dark:divide-slate-800/70">
                    {loading ? (
                      <tr><td colSpan={7} className="py-10 text-center text-[#6a7697]">{t.common.loading}</td></tr>
                    ) : (
                      pagedVehicles.map((v) => {
                        const redCount = v.poor_count || 0;
                        return (
                          <tr
                            key={v.vehicle_id}
                            onClick={() => navigate(`/explorer?vehicle=${v.vehicle_id}`)}
                            className="cursor-pointer hover:bg-white/70 dark:hover:bg-slate-800/50 transition-colors group"
                          >
                            <td className="py-2.5 pl-5 pr-2"><CarThumb hasIssue={redCount > 0} vehicleType={v.vehicle_type} /></td>
                            <td className="py-2.5 px-3 font-bold font-mono text-[#141b38] dark:text-white">{v.vehicle_id}</td>
                            <td className="py-2.5 px-3 font-medium text-[#20294a] dark:text-slate-100">
                              {v.make} {v.model} <span className="text-[#6a7697] font-normal">({v.year})</span>
                            </td>
                            <td className="py-2.5 px-3 tabular-nums text-[#4b5675] dark:text-slate-300">
                              {v.mileage.toLocaleString('fr-FR')} km
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span className={`inline-flex items-center justify-center min-w-[28px] h-7 px-2 rounded-full text-xs font-bold tabular-nums ${
                                redCount > 0
                                  ? 'bg-[#FCE4EA] text-[#D12C45] dark:bg-red-500/20 dark:text-red-300'
                                  : 'bg-[#EEF2F9] text-[#5c6887] dark:bg-slate-800 dark:text-slate-400'
                              }`}>
                                {redCount}
                              </span>
                            </td>
                            <td className="py-2.5 px-3"><StatusBadge status={v.overall_state || 'No data'} /></td>
                            <td className="py-2.5 pl-2 pr-5 text-right">
                              <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#edf2fa] dark:bg-slate-800 text-[#2b3454] dark:text-slate-300 group-hover:bg-[#212a4f] group-hover:text-white transition-colors">
                                <ChevronRight className="w-4 h-4" />
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              )}
            </div>

            {/* Footer with Hint + Pagination */}
            <div className="px-4 py-2.5 border-t border-[#eaf0f8] dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12px] text-[#4c587a] dark:text-slate-400">
                <Info className="w-4 h-4 text-[#2b3454] dark:text-cyan-400 shrink-0" />
                <span>
                  {isFr
                    ? 'Sélectionnez un accident pour explorer l’état du véhicule en 3D'
                    : 'Select an accident to explore the vehicle condition in 3D'}
                </span>
              </div>

              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
            </div>
          </div>

          {/* Right-side atmospheric poetic tagline matching reference */}
          <div className="hidden lg:flex flex-col justify-end pb-14 pl-4 shrink-0 relative z-10 select-none">
            <div className="border-l-2 border-[#39456b]/70 dark:border-cyan-400/60 pl-4 space-y-0.5 text-[17px] italic font-medium text-[#3b476b] dark:text-slate-300 leading-snug">
              <div>{isFr ? 'Analyser.' : 'Analyze.'}</div>
              <div>{isFr ? 'Comprendre.' : 'Understand.'}</div>
              <div>{isFr ? 'Prévenir.' : 'Prevent.'}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
