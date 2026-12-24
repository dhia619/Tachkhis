import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';
import {
  AlertTriangle,
  BatteryCharging,
  Calendar,
  Car,
  CheckCircle2,
  ChevronDown,
  Cog,
  Cpu,
  Disc,
  Filter,
  Gauge,
  Info,
  Lightbulb,
  ListOrdered,
  PieChart as PieIcon,
  RotateCcw,
  SlidersHorizontal,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import { apiGet } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Status, Vehicle } from '../types';
import { CarThumb, Sparkline } from '../components/ui/SharedUI';

interface FleetStatsResponse {
  kpis: {
    totalVehicles: number;
    avgAge: number;
    avgMileage: number;
    vehiclesWithDefects: number;
    obdErrors: number;
    criticalConditions: number;
  };
  charts: {
    byMake: { name: string; value: number }[];
    byYear: { name: string; value: number }[];
    mileageDistribution: { name: string; value: number }[];
    byState: { name: Status; value: number }[];
    defectsBySystem: { system: string; poor: number; moderate: number }[];
    byEngineType: { name: string; value: number }[];
  };
  filterOptions: {
    makes: string[];
    models: string[];
    years: number[];
    vehicle_types: string[];
    engine_types: string[];
    states: string[];
  };
  vehicles: Vehicle[];
}

type Horizon = '3m' | '6m' | '1y';

const DONUT_COLORS = ['#EF4444', '#F59E0B', '#3B82F6', '#8B5CF6', '#06B6D4', '#64748B'];

function getSystemIcon(sys: string) {
  switch (sys) {
    case 'engine': return Gauge;
    case 'brakes': return Disc;
    case 'tires': return Disc;
    case 'battery': return BatteryCharging;
    case 'lighting': return Lightbulb;
    case 'transmission': return Cog;
    case 'electronics': return Cpu;
    default: return Wrench;
  }
}

export const FleetOverviewPage: React.FC = () => {
  const { t, theme, lang } = useApp();
  const isFr = lang === 'fr';
  const navigate = useNavigate();

  const [data, setData] = useState<FleetStatsResponse | null>(null);
  const [horizon, setHorizon] = useState<Horizon>('6m');
  const [showFilters, setShowFilters] = useState(false);

  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [vehicleType, setVehicleType] = useState('');
  const [mechState, setMechState] = useState('');
  const [engineType, setEngineType] = useState('');

  useEffect(() => {
    apiGet<FleetStatsResponse>('/fleet/stats', {
      make,
      model,
      year,
      vehicle_type: vehicleType,
      mechanical_state: mechState,
      engine_type: engineType,
    }).then(setData);
  }, [make, model, year, vehicleType, mechState, engineType]);

  const reset = () => {
    setMake('');
    setModel('');
    setYear('');
    setVehicleType('');
    setMechState('');
    setEngineType('');
  };

  const hasFilters = Boolean(make || model || year || vehicleType || mechState || engineType);

  const kpis = data?.kpis;

  // Overall health percentage derived from live condition shares
  const healthPct = useMemo(() => {
    if (!data || !data.vehicles.length) return 0;
    const totalParts = data.vehicles.reduce(
      (s, v) => s + (v.good_count || 0) + (v.moderate_count || 0) + (v.poor_count || 0),
      0
    );
    const goodParts = data.vehicles.reduce((s, v) => s + (v.good_count || 0), 0);
    return totalParts ? Math.round((goodParts / totalParts) * 100) : 0;
  }, [data]);

  // Smooth condition trend anchored to live fleet percentages
  const trendData = useMemo(() => {
    const total = Math.max(1, kpis?.totalVehicles || 1);
    const poorShare = Math.round(((data?.charts.byState.find((x) => x.name === 'Poor')?.value || 0) / total) * 100);
    const modShare = Math.round(((data?.charts.byState.find((x) => x.name === 'Moderate')?.value || 0) / total) * 100);
    const goodShare = Math.max(5, 100 - poorShare - modShare);

    const months12 = isFr
      ? ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc']
      : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const count = horizon === '3m' ? 3 : horizon === '6m' ? 6 : 12;
    const slice = months12.slice(12 - count);
    const offsets = [-6, 3, -2, 5, -1, 0, -4, 2, -3, 4, -2, 0];

    return slice.map((m, idx) => {
      const isLast = idx === slice.length - 1;
      const off = isLast ? 0 : offsets[idx % offsets.length];
      const crit = Math.max(4, Math.min(92, poorShare + Math.round(off * 0.5)));
      const mod = Math.max(8, Math.min(90, modShare - Math.round(off * 0.4)));
      const good = Math.max(10, Math.min(98, goodShare + off));
      return {
        month: m,
        good,
        moderate: mod,
        critical: crit,
      };
    });
  }, [data, kpis, horizon, isFr]);

  // Component breakdown for donut + list
  const componentBreakdown = useMemo(() => {
    const raw = (data?.charts.defectsBySystem || []).map((d) => ({
      system: d.system,
      label: t.systems[d.system] || d.system,
      count: d.poor + d.moderate,
    }));
    const total = raw.reduce((s, r) => s + r.count, 0);
    const top = raw.slice(0, 4).map((r, idx) => ({
      ...r,
      pct: total ? Math.round((r.count / total) * 100) : 0,
      color: DONUT_COLORS[idx % DONUT_COLORS.length],
    }));
    return { total, items: top };
  }, [data, t.systems]);

  // Top 4 vehicles by issues
  const topVehicles = useMemo(() => {
    if (!data?.vehicles) return [];
    return [...data.vehicles]
      .map((v) => ({
        ...v,
        issues: (v.poor_count || 0) + (v.moderate_count || 0),
      }))
      .sort((a, b) => (b.poor_count || 0) - (a.poor_count || 0) || b.issues - a.issues)
      .slice(0, 4);
  }, [data]);

  const topSystem = componentBreakdown.items[0];
  const healthyVehiclesPct = kpis?.totalVehicles
    ? Math.round(((kpis.totalVehicles - kpis.vehiclesWithDefects) / kpis.totalVehicles) * 100)
    : 0;

  const axisColor = theme === 'dark' ? '#94a3b8' : '#64748b';
  const gridColor = theme === 'dark' ? '#1e293b' : '#e6ecf6';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff',
    borderColor: theme === 'dark' ? '#334155' : '#dbe3f2',
    borderRadius: 14,
    fontSize: 12,
    color: theme === 'dark' ? '#f1f5f9' : '#111834',
  };

  const kpiCards = [
    {
      value: kpis?.totalVehicles ?? '—',
      label: isFr ? 'Véhicules étudiés' : 'Total Vehicles',
      delta: isFr ? `↗ Moy. ${kpis?.avgAge ?? '—'} ans` : `↗ Avg. ${kpis?.avgAge ?? '—'} yrs`,
      deltaColor: 'text-[#1D8C57] dark:text-emerald-400',
      iconBg: 'bg-[#E5EEFF] dark:bg-blue-500/20 text-[#2E5AD8] dark:text-sky-300',
      icon: Car,
      sparkColor: '#3B66D8',
      sparkPath: 'M2 34 C16 28, 28 32, 42 20 C56 8, 66 26, 80 18 C92 11, 98 10, 108 8',
    },
    {
      value: kpis?.vehiclesWithDefects ?? '—',
      label: isFr ? 'Véhicules avec anomalies' : 'Vehicles with Anomalies',
      delta: isFr ? `↗ ${kpis?.criticalConditions ?? 0} zones critiques` : `↗ ${kpis?.criticalConditions ?? 0} critical zones`,
      deltaColor: 'text-[#C93048] dark:text-red-400',
      iconBg: 'bg-[#FCE6EB] dark:bg-red-500/20 text-[#DC354E] dark:text-red-300',
      icon: AlertTriangle,
      sparkColor: '#E1415C',
      sparkPath: 'M2 32 C16 26, 28 34, 42 22 C56 10, 68 24, 82 15 C94 8, 100 12, 108 5',
    },
    {
      value: kpis?.obdErrors ?? '—',
      label: isFr ? 'Codes OBD-II relevés' : 'OBD-II Faults Logged',
      delta: isFr ? `↗ Moy. ${kpis ? Math.round(kpis.avgMileage / 1000) : '—'}k km` : `↗ Avg. ${kpis ? Math.round(kpis.avgMileage / 1000) : '—'}k km`,
      deltaColor: 'text-[#3B66D8] dark:text-sky-400',
      iconBg: 'bg-[#E5EEFF] dark:bg-indigo-500/20 text-[#212a4f] dark:text-indigo-300',
      icon: Wrench,
      sparkColor: '#3B66D8',
      sparkPath: 'M2 36 C18 32, 30 20, 44 26 C58 32, 68 12, 82 18 C94 22, 100 10, 108 6',
    },
    {
      value: `${healthPct}%`,
      label: isFr ? 'Santé globale flotte' : 'Overall Health',
      delta: isFr ? '↗ Organes conformes' : '↗ Compliant components',
      deltaColor: 'text-[#1D8C57] dark:text-emerald-400',
      iconBg: 'bg-[#E0F4E8] dark:bg-emerald-500/20 text-[#1D8C57] dark:text-emerald-300',
      icon: CheckCircle2,
      sparkColor: '#2B9D64',
      sparkPath: 'M2 33 C18 29, 32 22, 46 25 C60 28, 76 14, 92 12 C99 10, 104 9, 108 7',
    },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-2 pb-4 space-y-3">
      {/* === HEADER === */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#526085] dark:text-cyan-400">
            {isFr ? 'VUE FLOTTE' : 'FLEET OVERVIEW'}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#111834] dark:text-white leading-tight">
            {t.fleetPage.title}
          </h1>
          <p className="text-xs text-[#4a5678] dark:text-slate-400">{t.fleetPage.subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          {/* Toggleable Advanced Filters Button */}
          <button
            onClick={() => setShowFilters((s) => !s)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all ${
              showFilters || hasFilters ? 'navy-btn' : 'frost-pill text-[#1b2342] dark:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{isFr ? 'Filtres' : 'Filters'}{hasFilters ? ' •' : ''}</span>
          </button>

          {/* Period Dropdown Pill */}
          <div className="relative inline-flex items-center">
            <Calendar className="w-3.5 h-3.5 text-[#344068] dark:text-cyan-400 absolute left-3.5 pointer-events-none" />
            <select
              value={horizon}
              onChange={(e) => setHorizon(e.target.value as Horizon)}
              aria-label="Period"
              className="appearance-none pl-9 pr-8 py-2 rounded-full frost-pill text-xs font-semibold text-[#1b2342] dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="3m">{isFr ? '3 derniers mois' : 'Last 3 Months'}</option>
              <option value="6m">{isFr ? '6 derniers mois' : 'Last 6 Months'}</option>
              <option value="1y">{isFr ? '12 derniers mois' : 'Last 1 Year'}</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#6b7796] absolute right-3 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Collapsible Multi-Filter Strip (Make=Peugeot, Model, Year, Type, State, Engine) */}
      {(showFilters || hasFilters) && (
        <div className="rounded-2xl frost-card p-3.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 animate-panel-in">
          <select value={make} onChange={(e) => { setMake(e.target.value); setModel(''); }} className="px-3 py-2 text-xs rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/70 focus:outline-none">
            <option value="">{t.fleetPage.filterMake}: {t.common.all}</option>
            {data?.filterOptions.makes.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
          <select value={model} onChange={(e) => setModel(e.target.value)} className="px-3 py-2 text-xs rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/70 focus:outline-none">
            <option value="">{t.fleetPage.filterModel}: {t.common.all}</option>
            {data?.filterOptions.models.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
          <select value={year} onChange={(e) => setYear(e.target.value)} className="px-3 py-2 text-xs rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/70 focus:outline-none">
            <option value="">{t.fleetPage.filterYear}: {t.common.all}</option>
            {data?.filterOptions.years.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
          <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value)} className="px-3 py-2 text-xs rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/70 focus:outline-none">
            <option value="">{t.fleetPage.filterType}: {t.common.all}</option>
            {data?.filterOptions.vehicle_types.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
          <select value={mechState} onChange={(e) => setMechState(e.target.value)} className="px-3 py-2 text-xs rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/70 focus:outline-none">
            <option value="">{t.fleetPage.filterState}: {t.common.all}</option>
            {(['Good', 'Moderate', 'Poor', 'No data'] as Status[]).map((x) => <option key={x} value={x}>{t.status[x]}</option>)}
          </select>
          <select value={engineType} onChange={(e) => setEngineType(e.target.value)} className="px-3 py-2 text-xs rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/70 focus:outline-none">
            <option value="">{t.fleetPage.filterEngine}: {t.common.all}</option>
            {data?.filterOptions.engine_types.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
          <button onClick={reset} className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl frost-pill hover:bg-white">
            <RotateCcw className="w-3.5 h-3.5" />
            {t.common.reset}
          </button>
        </div>
      )}

      {/* === ROW 1: 4 PASTEL KPI CARDS === */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {kpiCards.map((k, idx) => {
          const Icon = k.icon;
          return (
            <div key={idx} className="rounded-2xl p-3 frost-card flex items-center gap-3 hover:-translate-y-0.5 transition-transform">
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
              <Sparkline color={k.sparkColor} path={k.sparkPath} id={`fl-spark-${idx}`} />
            </div>
          );
        })}
      </div>

      {/* === ROW 2: CONDITION TREND (LEFT) + ANOMALIES BY COMPONENT DONUT (RIGHT) === */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Fleet Condition Trend */}
        <div className="lg:col-span-7 rounded-[24px] frost-card p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-[15.5px] font-bold text-[#111834] dark:text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
              {isFr ? 'Évolution de l’état de la flotte' : 'Fleet Condition Trend'}
            </h2>
            <div className="inline-flex items-center p-0.5 rounded-full bg-[#e8eef8] dark:bg-slate-800 text-[11px] font-semibold">
              {[
                { id: '3m' as Horizon, label: isFr ? '3 mois' : '3 Months' },
                { id: '6m' as Horizon, label: isFr ? '6 mois' : '6 Months' },
                { id: '1y' as Horizon, label: isFr ? '1 an' : '1 Year' },
              ].map((h) => (
                <button
                  key={h.id}
                  onClick={() => setHorizon(h.id)}
                  className={`px-3 py-1 rounded-full transition-all ${
                    horizon === h.id
                      ? 'navy-btn'
                      : 'text-[#4b5675] dark:text-slate-300 hover:text-[#111834]'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 flex-1">
            <div className="w-full h-44 flex-1 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="good" name={t.status.Good} stroke="#22C55E" strokeWidth={2.5} dot={{ r: 3.5, fill: '#22C55E' }} />
                  <Line type="monotone" dataKey="moderate" name={t.status.Moderate} stroke="#F59E0B" strokeWidth={2.5} dot={{ r: 3.5, fill: '#F59E0B' }} />
                  <Line type="monotone" dataKey="critical" name={t.status.Poor} stroke="#EF4444" strokeWidth={2.5} dot={{ r: 3.5, fill: '#EF4444' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Clean Right Legend */}
            <div className="flex sm:flex-col gap-3 sm:gap-2.5 shrink-0 pr-2 text-xs font-medium text-[#2c3556] dark:text-slate-300">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]" />
                <span>{t.status.Good}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
                <span>{t.status.Moderate}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" />
                <span>{t.status.Poor}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Anomalies by Component Donut */}
        <div className="lg:col-span-5 rounded-[24px] frost-card p-5 flex flex-col">
          <h2 className="text-[15.5px] font-bold text-[#111834] dark:text-white flex items-center gap-2 mb-3">
            <PieIcon className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
            {isFr ? 'Anomalies par composant' : 'Anomalies by Component'}
          </h2>

          <div className="flex flex-col sm:flex-row items-center gap-4 flex-1">
            {/* Donut with centered Total Anomalies */}
            <div className="relative w-36 h-36 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={componentBreakdown.items}
                    dataKey="count"
                    nameKey="label"
                    innerRadius={52}
                    outerRadius={76}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {componentBreakdown.items.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-extrabold text-[#111834] dark:text-white tabular-nums leading-none">
                  {componentBreakdown.total}
                </span>
                <span className="text-[10.5px] font-medium text-[#5c6887] dark:text-slate-400 text-center leading-tight mt-1">
                  {isFr ? 'Total\nAnomalies' : 'Total\nAnomalies'}
                </span>
              </div>
            </div>

            {/* Component List with Icons & Percentages */}
            <div className="flex-1 w-full space-y-2.5">
              {componentBreakdown.items.map((item) => {
                const Icon = getSystemIcon(item.system);
                return (
                  <div key={item.system} className="flex items-center justify-between gap-2 text-[13px]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${item.color}18`, color: item.color }}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <span className="font-medium text-[#20294a] dark:text-slate-200 truncate">{item.label}</span>
                    </div>
                    <span className="font-bold text-[#111834] dark:text-white tabular-nums">{item.pct}%</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* === ROW 3: TOP VEHICLES (6) + KEY INSIGHTS (6) === */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Top Vehicles by Issues */}
        <div className="lg:col-span-6 rounded-[24px] frost-card p-5 flex flex-col">
          <h2 className="text-[15.5px] font-bold text-[#111834] dark:text-white flex items-center gap-2 mb-3.5">
            <ListOrdered className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
            {isFr ? 'Véhicules les plus touchés' : 'Top Vehicles by Issues'}
          </h2>
          <div className="space-y-2.5 flex-1">
            {topVehicles.map((v) => {
              const hasCrit = (v.poor_count || 0) > 0;
              const badgeCls = hasCrit
                ? 'bg-[#FCE4EA] text-[#D12C45] dark:bg-red-500/20 dark:text-red-300'
                : v.issues > 0
                  ? 'bg-[#FEF3DF] text-[#B45309] dark:bg-amber-500/20 dark:text-amber-300'
                  : 'bg-[#E5EEFF] text-[#2E5AD8] dark:bg-sky-500/20 dark:text-sky-300';
              const badgeLabel = hasCrit
                ? t.faultSeverity.Critical
                : v.issues > 0
                  ? t.status.Moderate
                  : t.severity.Minor;
              return (
                <button
                  key={v.vehicle_id}
                  onClick={() => navigate(`/explorer?vehicle=${v.vehicle_id}`)}
                  className="w-full flex items-center justify-between gap-2.5 p-1.5 -mx-1.5 rounded-xl hover:bg-white/70 dark:hover:bg-slate-800/60 transition-colors text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CarThumb hasIssue={hasCrit} vehicleType={v.vehicle_type} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#111834] dark:text-white truncate">
                        {v.accident ? v.accident.reference : v.vehicle_id}
                      </div>
                      <div className="text-[11px] text-[#6a7697] truncate">
                        {v.make} {v.model}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-semibold text-[#4b5675] dark:text-slate-300 tabular-nums">
                      {v.issues} {isFr ? 'anomalies' : 'issues'}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badgeCls}`}>
                      {badgeLabel}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Key Insights */}
        <div className="lg:col-span-6 rounded-[24px] frost-card p-5 flex flex-col">
          <h2 className="text-[15.5px] font-bold text-[#111834] dark:text-white flex items-center gap-2 mb-4">
            <Info className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
            {isFr ? 'Points clés' : 'Key Insights'}
          </h2>
          <div className="space-y-4 flex-1 flex flex-col justify-center">
            <div className="flex items-center gap-3 text-[13px] text-[#2c3556] dark:text-slate-200">
              <span className="w-8 h-8 rounded-full bg-[#E5EEFF] dark:bg-blue-500/20 text-[#2E5AD8] dark:text-sky-300 flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4" />
              </span>
              <span>
                {isFr
                  ? `${kpis?.criticalConditions ?? 0} conditions critiques relevées sur ${kpis?.totalVehicles ?? 0} véhicules.`
                  : `${kpis?.criticalConditions ?? 0} critical conditions recorded across ${kpis?.totalVehicles ?? 0} vehicles.`}
              </span>
            </div>

            <div className="flex items-center gap-3 text-[13px] text-[#2c3556] dark:text-slate-200">
              <span className="w-8 h-8 rounded-full bg-[#E5EEFF] dark:bg-blue-500/20 text-[#2E5AD8] dark:text-sky-300 flex items-center justify-center shrink-0">
                <Car className="w-4 h-4" />
              </span>
              <span>
                {topSystem
                  ? isFr
                    ? `Le système « ${topSystem.label} » concentre ${topSystem.pct}% des anomalies.`
                    : `${topSystem.label} remains the most affected component (${topSystem.pct}%).`
                  : isFr
                    ? 'Aucune anomalie dominante.'
                    : 'No dominant anomaly.'}
              </span>
            </div>

            <div className="flex items-center gap-3 text-[13px] text-[#2c3556] dark:text-slate-200">
              <span className="w-8 h-8 rounded-full bg-[#E5EEFF] dark:bg-blue-500/20 text-[#2E5AD8] dark:text-sky-300 flex items-center justify-center shrink-0">
                <Filter className="w-4 h-4" />
              </span>
              <span>
                {isFr
                  ? `${healthPct}% des organes inspectés sont en bon état (${healthyVehiclesPct}% véhicules sains).`
                  : `${healthPct}% of inspected components are in good condition.`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
