import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Box,
  Car,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cog,
  Cpu,
  Gauge,
  Lightbulb,
  RefreshCw,
  Search,
  Wrench,
  Zap,
} from 'lucide-react';
import { apiGet } from '../lib/api';
import { FaultCode, FaultSystem } from '../types';
import { useApp } from '../context/AppContext';
import { FaultSeverityBadge, ReliabilityBadge } from '../components/StatusBadge';

const SYSTEM_GROUPS: FaultSystem[] = ['Engine', 'ABS/ESC', 'Transmission', 'Sensor', 'Electrical'];
const PAGE_SIZE = 5;

const CAUSES_BY_CODE: Record<string, { fr: string[]; en: string[] }> = {
  P0301: {
    fr: ['Bougie d’allumage ou bobine défectueuse', 'Problème d’injecteur de carburant', 'Pression de carburant insuffisante', 'Défaut mécanique interne (compression)'],
    en: ['Faulty spark plug or ignition coil', 'Fuel injector problem', 'Low fuel pressure', 'Engine mechanical issue'],
  },
  P0300: {
    fr: ['Allumage défaillant sur plusieurs cylindres', 'Prise d’air à l’admission', 'Qualité ou pression carburant irrégulière', 'Capteur vilebrequin/arbre à cames perturbé'],
    en: ['Multi-cylinder ignition wear', 'Intake air vacuum leak', 'Irregular fuel pressure or quality', 'Crankshaft/camshaft sensor glitch'],
  },
  P0128: {
    fr: ['Thermostat bloqué en position ouverte', 'Capteur de température liquide défaillant', 'Niveau de liquide de refroidissement bas'],
    en: ['Thermostat stuck open', 'Faulty coolant temperature sensor', 'Low coolant level'],
  },
  C0035: {
    fr: ['Capteur de vitesse roue avant gauche encrassé ou HS', 'Faisceau ou connecteur coupé / oxydé', 'Cible magnétique de moyeu endommagée'],
    en: ['Dirty or faulty front-left wheel speed sensor', 'Damaged wiring harness or connector', 'Damaged wheel hub tone ring'],
  },
  C0040: {
    fr: ['Entrefer capteur roue avant droite hors tolérance', 'Faux contact faisceau ABS', 'Capteur de roue vieillissant'],
    en: ['Front-right wheel sensor air gap out of spec', 'Intermittent ABS harness contact', 'Aging wheel speed sensor'],
  },
  U0121: {
    fr: ['Rupture alimentation ou masse du module ABS', 'Défaut bus CAN ou connecteur calculateur', 'Module de commande ABS/ESC défaillant'],
    en: ['ABS module power or ground loss', 'CAN bus communication or connector fault', 'Faulty ABS/ESC control module'],
  },
  P0730: {
    fr: ['Niveau ou qualité d’huile de boîte dégradée', 'Électrovanne de pression défaillante', 'Usure des embrayages internes de boîte'],
    en: ['Low or degraded transmission fluid', 'Faulty shift pressure solenoid', 'Internal transmission clutch wear'],
  },
  B1318: {
    fr: ['Batterie 12V en fin de vie ou déchargée', 'Alternateur délivrant une tension insuffisante', 'Cosses batterie oxydées ou desserrées'],
    en: ['Weak or discharged 12V battery', 'Insufficient alternator charging output', 'Corroded or loose battery terminals'],
  },
  B1045: {
    fr: ['Ampoule de feu stop grillée', 'Faisceau arrière coupé ou faux contact', 'Contacteur de pédale de frein défaillant'],
    en: ['Burned-out rear brake bulb', 'Open rear wiring circuit', 'Faulty brake pedal switch'],
  },
};

function getCauses(f: FaultCode, isFr: boolean): string[] {
  const custom = CAUSES_BY_CODE[f.code];
  if (custom) return isFr ? custom.fr : custom.en;
  if (f.system === 'Engine') {
    return isFr
      ? ['Capteur moteur encrassé ou hors plage', 'Faisceau électrique ou connectique oxydée', 'Usure d’un composant d’alimentation ou d’allumage']
      : ['Dirty or out-of-range engine sensor', 'Corroded wiring or connector', 'Fuel or ignition component wear'];
  }
  if (f.system === 'ABS/ESC') {
    return isFr
      ? ['Capteur de vitesse roue ou angle de braquage défaillant', 'Connecteur exposé à l’humidité', 'Défaut de relais ou module hydraulique ABS']
      : ['Wheel speed or steering angle sensor fault', 'Moisture-exposed connector', 'ABS valve relay or hydraulic unit fault'];
  }
  return isFr
    ? ['Capteur ou faisceau dégradé', 'Tension d’alimentation instable', 'Composant électronique vieillissant']
    : ['Degraded sensor or wiring harness', 'Unstable supply voltage', 'Aging electronic component'];
}

function getSystemIcon(sys: FaultSystem) {
  switch (sys) {
    case 'Engine': return Gauge;
    case 'ABS/ESC': return Cpu;
    case 'Transmission': return Cog;
    case 'Sensor': return Cpu;
    case 'Electrical': return Zap;
  }
}

export const DiagnosticsPage: React.FC = () => {
  const { lang, t } = useApp();
  const isFr = lang === 'fr';
  const navigate = useNavigate();

  const [items, setItems] = useState<FaultCode[]>([]);
  const [systemCounts, setSystemCounts] = useState<Record<string, number>>({});
  const [system, setSystem] = useState('');
  const [severity, setSeverity] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<FaultCode | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [refreshNonce, setRefreshNonce] = useState(0);

  useEffect(() => {
    setLoading(true);
    apiGet<{ items: FaultCode[]; systemCounts: Record<string, number> }>('/diagnostics', {
      system,
      severity,
      search,
    })
      .then((res) => {
        setItems(res.items);
        setSystemCounts(res.systemCounts);
        setPage(1);
        setSelected((prev) => {
          if (prev && res.items.find((x) => x.fault_id === prev.fault_id)) return prev;
          return res.items[0] || null;
        });
      })
      .finally(() => setLoading(false));
  }, [system, severity, search, refreshNonce]);

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const pagedItems = useMemo(
    () => items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [items, page]
  );

  const criticalCount = useMemo(
    () => items.filter((i) => i.severity === 'Critical' || i.severity === 'High').length,
    [items]
  );
  const minorCount = items.length - criticalCount;
  const latestDate = items[0]?.recorded_at || '2026-12-18';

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
              {isFr ? 'Diagnostics' : 'Diagnostics'}
            </h1>
            <p className="text-xs text-[#4a5678] dark:text-slate-400">
              {t.diagnosticsPage.subtitle}
            </p>
          </div>
        </div>

        {/* Compact Search & System Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#526085] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="P0301, C0035, Peugeot..."
              className="pl-9 pr-3 py-1.5 rounded-full frost-pill text-xs text-[#111834] dark:text-white placeholder:text-[#7c88a8] focus:outline-none w-48 sm:w-56"
            />
          </div>
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            aria-label={t.diagnosticsPage.colSeverity}
            className="px-3 py-1.5 rounded-full frost-pill text-xs font-semibold text-[#1b2342] dark:text-slate-200 focus:outline-none"
          >
            <option value="">{t.diagnosticsPage.colSeverity}: {t.common.all}</option>
            {(['Critical', 'High', 'Medium', 'Low'] as const).map((s) => (
              <option key={s} value={s}>{t.faultSeverity[s]}</option>
            ))}
          </select>
        </div>
      </div>

      {/* System Group Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          onClick={() => setSystem('')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
            system === '' ? 'navy-btn' : 'frost-pill text-[#3c4668] dark:text-slate-300 hover:bg-white'
          }`}
        >
          {t.common.all} ({Object.values(systemCounts).reduce((a, b) => a + b, 0)})
        </button>
        {SYSTEM_GROUPS.map((g) => (
          <button
            key={g}
            onClick={() => setSystem(g)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
              system === g ? 'navy-btn' : 'frost-pill text-[#3c4668] dark:text-slate-300 hover:bg-white'
            }`}
          >
            {t.systems[g] || g} ({systemCounts[g] || 0})
          </button>
        ))}
      </div>

      {/* === MAIN 2-COLUMN SPLIT (7 + 5) === */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Fault Codes Card */}
        <div className="lg:col-span-7 rounded-[24px] frost-card overflow-hidden flex flex-col justify-between">
          <div>
            <div className="px-5 py-4 border-b border-[#e6ecf6] dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Cpu className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
                <h2 className="text-[15.5px] font-bold text-[#111834] dark:text-white">
                  {isFr ? 'Codes défaut' : 'Fault Codes'}
                </h2>
              </div>
              <button
                onClick={() => setRefreshNonce((n) => n + 1)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full frost-pill text-xs font-semibold text-[#1b2342] dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>{isFr ? 'Actualiser' : 'Refresh'}</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="text-[11.5px] font-semibold text-[#6a7697] dark:text-slate-400 border-b border-[#eaf0f8] dark:border-slate-800/80">
                  <tr>
                    <th className="py-3 pl-5 pr-3">{t.diagnosticsPage.colCode}</th>
                    <th className="py-3 px-3">{t.diagnosticsPage.colSeverity}</th>
                    <th className="py-3 px-3">{t.diagnosticsPage.colDesc}</th>
                    <th className="py-3 px-3">{t.diagnosticsPage.colSystem}</th>
                    <th className="py-3 pl-3 pr-5">{isFr ? 'Statut' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ecf0f8] dark:divide-slate-800/70">
                  {loading ? (
                    <tr><td colSpan={5} className="py-12 text-center text-[#6a7697]">{t.common.loading}</td></tr>
                  ) : pagedItems.length === 0 ? (
                    <tr><td colSpan={5} className="py-12 text-center text-[#6a7697]">{t.common.noResults}</td></tr>
                  ) : (
                    pagedItems.map((f) => {
                      const isSel = selected?.fault_id === f.fault_id;
                      const isActive = f.severity === 'Critical' || f.severity === 'High';
                      const SysIcon = getSystemIcon(f.system);
                      return (
                        <tr
                          key={f.fault_id}
                          onClick={() => setSelected(f)}
                          className={`cursor-pointer transition-colors ${
                            isSel
                              ? 'bg-[#FCE8EC]/75 dark:bg-red-500/15'
                              : 'hover:bg-white/70 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <td className="py-3 pl-5 pr-3 font-mono font-bold text-[#111834] dark:text-white whitespace-nowrap">
                            {f.code}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <FaultSeverityBadge severity={f.severity} />
                          </td>
                          <td className="py-3 px-3 text-[#20294a] dark:text-slate-200 max-w-[240px]">
                            <div className="truncate font-medium">
                              {isFr ? f.description_fr : f.description_en}
                            </div>
                            <div className="text-[11px] text-[#6a7697] truncate">
                              {f.make} {f.model} ({f.year})
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap text-[#2c3556] dark:text-slate-300">
                            <span className="inline-flex items-center gap-1.5 font-medium">
                              <SysIcon className="w-3.5 h-3.5 text-[#3b4668] dark:text-cyan-400" />
                              {t.systems[f.system] || f.system}
                            </span>
                          </td>
                          <td className="py-3 pl-3 pr-5 whitespace-nowrap">
                            {isActive ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FDEBEF] dark:bg-red-500/20 text-[#C92E47] dark:text-red-300 text-[11px] font-semibold">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#E13A55]" />
                                {isFr ? 'Actif' : 'Active'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FEF3DF] dark:bg-amber-500/20 text-[#B45309] dark:text-amber-300 text-[11px] font-semibold">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
                                {isFr ? 'Mémorisé' : 'Stored'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination Footer */}
          <div className="px-5 py-3 border-t border-[#eaf0f8] dark:border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-[#5c6887] dark:text-slate-400 tabular-nums">
              {items.length} {isFr ? 'codes trouvés' : 'codes found'}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="w-7 h-7 rounded-full bg-[#eef2fa] dark:bg-slate-800 flex items-center justify-center disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 font-mono font-semibold text-[#1e2646] dark:text-slate-200 tabular-nums">
                {page} / {totalPages}
              </span>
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

        {/* Right: Code Details Card */}
        <div className="lg:col-span-5 rounded-[24px] frost-card p-5 flex flex-col justify-between gap-4">
          {selected ? (
            <>
              <div className="space-y-4">
                {/* Header */}
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#e6ecf6] dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
                    <h2 className="text-[15.5px] font-bold text-[#111834] dark:text-white">
                      {isFr ? 'Détails du code' : 'Code Details'}
                    </h2>
                  </div>
                  <FaultSeverityBadge severity={selected.severity} />
                </div>

                {/* Big Code + Subtitle + Explanation */}
                <div className="space-y-1.5">
                  <div className="text-3xl font-extrabold font-mono tracking-tight text-[#111834] dark:text-white">
                    {selected.code}
                  </div>
                  <div className="text-sm font-bold text-[#20294a] dark:text-slate-200">
                    {isFr ? selected.description_fr : selected.description_en}
                  </div>
                  <p className="text-[12.5px] text-[#465273] dark:text-slate-300 leading-relaxed pt-1">
                    {isFr
                      ? `Ce code concerne le système « ${t.systems[selected.system] || selected.system} » du véhicule ${selected.make} ${selected.model} (${selected.year}).`
                      : `This diagnostic trouble code affects the "${t.systems[selected.system] || selected.system}" system on ${selected.make} ${selected.model} (${selected.year}).`}
                  </p>
                </div>

                {/* Possible Causes */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#111834] dark:text-white">
                    <Lightbulb className="w-4 h-4 text-[#212a4f] dark:text-amber-400" />
                    <span>{isFr ? 'Causes possibles' : 'Possible Causes'}</span>
                  </div>
                  <ul className="space-y-1.5 pl-6 list-disc text-[12.5px] text-[#3b4668] dark:text-slate-300">
                    {getCauses(selected, isFr).map((cause, idx) => (
                      <li key={idx}>{cause}</li>
                    ))}
                  </ul>
                </div>

                {/* Possible Effects */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#111834] dark:text-white">
                    <Wrench className="w-4 h-4 text-[#212a4f] dark:text-cyan-400" />
                    <span>{isFr ? 'Effets possibles' : 'Possible Effects'}</span>
                  </div>
                  <p className="text-[12.5px] text-[#3b4668] dark:text-slate-300 leading-relaxed">
                    {isFr ? selected.possible_effects_fr : selected.possible_effects_en}
                  </p>
                </div>
              </div>

              {/* Footer Meta + Jump to 3D */}
              <div className="pt-3 border-t border-[#e6ecf6] dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-[11.5px] text-[#5c6887] dark:text-slate-400">
                  <span>{t.origins[selected.source] || selected.source} · {selected.recorded_at}</span>
                  <ReliabilityBadge reliability={selected.reliability} />
                </div>
                <Link
                  to={`/explorer?vehicle=${selected.vehicle_id}&part=${selected.part_id}`}
                  className="flex items-center justify-center gap-2 w-full py-2.5 rounded-full navy-btn text-xs font-semibold transition-all"
                >
                  <Box className="w-4 h-4" />
                  <span>{t.diagnosticsPage.jump3d}</span>
                </Link>
              </div>
            </>
          ) : (
            <div className="py-16 text-center text-xs text-[#6a7697]">
              {t.diagnosticsPage.selectPrompt}
            </div>
          )}
        </div>
      </div>

      {/* === BOTTOM 3 PASTEL GLASS SUMMARY CARDS === */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: ECU Status */}
        <div className="rounded-[22px] frost-card p-5 flex items-center justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#465273] dark:text-slate-400">
              <Car className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
              <span>{isFr ? 'État des calculateurs (ECU)' : 'ECU Status'}</span>
            </div>
            <div className="flex items-center gap-2 text-base font-extrabold text-[#111834] dark:text-white">
              <span className={`w-2.5 h-2.5 rounded-full ${criticalCount > 0 ? 'bg-[#EF4444]' : 'bg-[#22C55E]'}`} />
              <span>
                {criticalCount > 0
                  ? (isFr ? `${criticalCount} alertes critiques` : `${criticalCount} Critical Alerts`)
                  : (isFr ? 'Tous systèmes en ligne' : 'All Systems Online')}
              </span>
            </div>
            <div className="text-xs text-[#5c6887] dark:text-slate-400">
              {isFr ? 'Surveillance OBD-II active' : 'No unmonitored ECU subsystems'}
            </div>
          </div>
          <svg viewBox="0 0 100 44" className="w-24 h-11 shrink-0" fill="none" aria-hidden="true">
            <path d="M2 36 C16 32, 26 24, 42 28 C58 32, 70 12, 84 18 C92 21, 96 14, 99 10 L99 44 L2 44 Z" fill="#22C55E" fillOpacity="0.14" />
            <path d="M2 36 C16 32, 26 24, 42 28 C58 32, 70 12, 84 18 C92 21, 96 14, 99 10" stroke="#22C55E" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </div>

        {/* Card 2: Total Fault Codes */}
        <div className="rounded-[22px] frost-card p-5 flex items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#465273] dark:text-slate-400">
              <BarChart3 className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
              <span>{isFr ? 'Total codes défaut' : 'Total Fault Codes'}</span>
            </div>
            <div className="text-3xl font-extrabold text-[#111834] dark:text-white tabular-nums leading-tight">
              {items.length}
            </div>
            <div className="text-xs text-[#5c6887] dark:text-slate-400 tabular-nums">
              {criticalCount} {isFr ? 'critiques' : 'critical'} · {minorCount} {isFr ? 'mineurs' : 'minor'}
            </div>
          </div>
          <div className="flex items-end gap-1.5 h-14 pr-1" aria-hidden="true">
            {[22, 30, 38, 46, 54].map((h, i) => (
              <span
                key={i}
                className="w-2.5 rounded-t-md bg-gradient-to-t from-[#5c72b8] to-[#98aae3] dark:from-cyan-600 dark:to-cyan-300"
                style={{ height: `${h}%`, opacity: 0.45 + i * 0.14 }}
              />
            ))}
          </div>
        </div>

        {/* Card 3: Last Scan + Isometric OBD-II Connector */}
        <div className="rounded-[22px] frost-card p-5 flex items-center justify-between gap-3 overflow-hidden">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#465273] dark:text-slate-400">
              <Clock className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
              <span>{isFr ? 'Dernier scan OBD-II' : 'Last Scan'}</span>
            </div>
            <div className="text-lg font-extrabold text-[#111834] dark:text-white tabular-nums">
              {latestDate.split('-').reverse().join('/')}
            </div>
            <div className="text-xs text-[#5c6887] dark:text-slate-400">
              {isFr ? 'Lecture automatique' : 'Automatic scan'}
            </div>
          </div>

          {/* Crisp Isometric OBD-II Plug SVG */}
          <svg viewBox="0 0 90 66" className="w-20 h-16 shrink-0 drop-shadow-sm" fill="none" aria-hidden="true">
            <path d="M18 28 L46 14 L78 26 L50 42 Z" fill="#dbe3f5" stroke="#8fa1cc" strokeWidth="1.2" />
            <path d="M18 28 L50 42 L50 56 L18 42 Z" fill="#c3d0ec" stroke="#8fa1cc" strokeWidth="1.2" />
            <path d="M50 42 L78 26 L78 40 L50 56 Z" fill="#aebfe4" stroke="#8fa1cc" strokeWidth="1.2" />
            <path d="M24 33 L45 42 L45 50 L24 41 Z" fill="#3a476e" />
            {[0, 1, 2, 3].map((p) => (
              <circle key={p} cx={28 + p * 4.5} cy={38 + p * 1.9} r="1" fill="#dbeafe" />
            ))}
            {[0, 1, 2, 3].map((p) => (
              <circle key={`b-${p}`} cx={28 + p * 4.5} cy={41.5 + p * 1.9} r="1" fill="#dbeafe" />
            ))}
          </svg>
        </div>
      </div>
    </div>
  );
};
