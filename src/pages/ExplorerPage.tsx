import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Car,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cpu,
  Eye,
  EyeOff,
  FileText,
  Filter,
  Info,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCw,
  ShieldCheck,
  Wrench,
  X,
  Zap,
  Disc,
  Gauge,
  BatteryCharging,
  Lightbulb,
  Navigation2,
  Cog,
} from 'lucide-react';
import { apiGet } from '../lib/api';
import { LayerType, ReportBundle, Status, SystemCondition, Vehicle, VehicleDetailResponse } from '../types';
import { useApp } from '../context/AppContext';
import { CameraPreset, VehicleScene } from '../components/car/VehicleScene';
import { ReliabilityBadge, StatusBadge } from '../components/StatusBadge';
import { STATUS_COLORS } from '../i18n/translations';
import { generatePdfReport } from '../utils/pdfReport';

type ViewMode = '3d' | '2d' | 'schema';

const HOTSPOTS_2D: Record<string, { x: number; y: number }> = {
  lights_front: { x: 240, y: 52 },
  engine_bay: { x: 240, y: 112 },
  battery: { x: 295, y: 95 },
  electronics_abs: { x: 185, y: 120 },
  suspension_front: { x: 240, y: 162 },
  steering: { x: 205, y: 200 },
  transmission: { x: 240, y: 245 },
  tire_front_left: { x: 132, y: 128 },
  tire_front_right: { x: 348, y: 128 },
  brake_front_left: { x: 162, y: 128 },
  brake_front_right: { x: 318, y: 128 },
  suspension_rear: { x: 240, y: 345 },
  tire_rear_left: { x: 132, y: 348 },
  tire_rear_right: { x: 348, y: 348 },
  brake_rear_left: { x: 162, y: 348 },
  brake_rear_right: { x: 318, y: 348 },
  lights_rear: { x: 240, y: 422 },
};

const PartThumbnail: React.FC<{ condition: SystemCondition }> = ({ condition }) => {
  const stColor = STATUS_COLORS[condition.status];
  if (condition.system === 'brakes') {
    return (
      <div className="w-24 h-24 rounded-2xl overflow-hidden bg-gradient-to-br from-[#f3f6fc] to-[#e4eaf6] dark:from-slate-800 dark:to-slate-900 border border-white/90 dark:border-slate-700 shadow-sm shrink-0 flex items-center justify-center p-2">
        <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-sm" aria-hidden="true">
          <defs>
            <radialGradient id="rotorGrad" cx="45%" cy="40%" r="55%">
              <stop offset="0%" stopColor="#f1f5f9" />
              <stop offset="65%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#94a3b8" />
            </radialGradient>
            <linearGradient id="caliperGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={condition.status === 'Poor' ? '#f87171' : stColor} />
              <stop offset="100%" stopColor={condition.status === 'Poor' ? '#dc2626' : stColor} />
            </linearGradient>
          </defs>
          {/* Ventilated disc */}
          <circle cx="46" cy="50" r="36" fill="url(#rotorGrad)" stroke="#64748b" strokeWidth="1.5" />
          <circle cx="46" cy="50" r="24" fill="none" stroke="#94a3b8" strokeWidth="0.8" strokeDasharray="3 3" />
          {/* Perforation holes */}
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <g key={deg}>
                <circle cx={46 + Math.cos(rad) * 29} cy={50 + Math.sin(rad) * 29} r="1.4" fill="#475569" />
                <circle cx={46 + Math.cos(rad + 0.25) * 23} cy={50 + Math.sin(rad + 0.25) * 23} r="1.3" fill="#475569" />
              </g>
            );
          })}
          {/* Hub */}
          <circle cx="46" cy="50" r="14" fill="#64748b" stroke="#475569" strokeWidth="1.2" />
          <circle cx="46" cy="50" r="6" fill="#334155" />
          {[0, 72, 144, 216, 288].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return <circle key={deg} cx={46 + Math.cos(rad) * 10} cy={50 + Math.sin(rad) * 10} r="1.6" fill="#1e293b" />;
          })}
          {/* Caliper */}
          <path
            d="M62 20 C76 22, 86 35, 86 50 C86 65, 76 78, 62 80 L55 72 C65 69, 71 60, 71 50 C71 40, 65 31, 55 28 Z"
            fill="url(#caliperGrad)"
            stroke="#ffffff"
            strokeWidth="1.2"
          />
          <rect x="74" y="42" width="6" height="16" rx="2" fill="#ffffff" fillOpacity="0.35" />
        </svg>
      </div>
    );
  }
  const Icon =
    condition.system === 'tires' ? Disc :
    condition.system === 'engine' ? Gauge :
    condition.system === 'battery' ? BatteryCharging :
    condition.system === 'lighting' ? Lightbulb :
    condition.system === 'steering' ? Navigation2 :
    condition.system === 'transmission' ? Cog :
    condition.system === 'electronics' ? Cpu :
    Wrench;
  return (
    <div
      className="w-24 h-24 rounded-2xl flex items-center justify-center shrink-0 border border-white/90 dark:border-slate-700 shadow-sm"
      style={{
        background: `radial-gradient(circle at 30% 25%, #ffffff 0%, ${stColor}22 100%)`,
      }}
    >
      <Icon className="w-11 h-11" style={{ color: stColor }} strokeWidth={1.7} />
    </div>
  );
};

export const ExplorerPage: React.FC = () => {
  const { lang, theme, t } = useApp();
  const isFr = lang === 'fr';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedVehicle = searchParams.get('vehicle') || 'VEH-00001';
  const requestedPart = searchParams.get('part') || null;
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [vehiclesList, setVehiclesList] = useState<Vehicle[]>([]);
  const [detail, setDetail] = useState<VehicleDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(requestedPart);
  const [viewMode, setViewMode] = useState<ViewMode>('3d');
  const [xray, setXray] = useState(true);
  const [showOnlyProblems, setShowOnlyProblems] = useState(false);
  const [activeLayer, setActiveLayer] = useState<LayerType>('All');
  const [preset, setPreset] = useState<CameraPreset>('iso');
  const [presetNonce, setPresetNonce] = useState(0);
  const [focusNonce, setFocusNonce] = useState(() => (requestedPart ? 1 : 0));
  const [zoomCommand, setZoomCommand] = useState<{ delta: number; nonce: number } | null>(null);
  const [snapIdxPos, setSnapIdxPos] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    apiGet<{ items: Vehicle[] }>('/vehicles').then((res) => setVehiclesList(res.items)).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    apiGet<VehicleDetailResponse>(`/vehicles/${requestedVehicle}`)
      .then((res) => {
        setDetail(res);
        const latestPos = Math.max(0, res.snapshots.length - 1);
        setSnapIdxPos(latestPos);
        if (requestedPart) {
          setSelectedPartId(requestedPart);
        } else {
          // Auto-select first Poor part (prefer brake_front_left so it mirrors the showcase layout)
          const latestSnap = res.snapshots[latestPos];
          const latestConds = res.conditions.filter((c) => c.snapshot_index === latestSnap?.snapshot_index);
          const preferred =
            latestConds.find((c) => c.part_id === 'brake_front_left' && c.status === 'Poor') ||
            latestConds.find((c) => c.status === 'Poor') ||
            latestConds.find((c) => c.status === 'Moderate') ||
            latestConds[0];
          setSelectedPartId(preferred?.part_id || null);
        }
      })
      .finally(() => setLoading(false));
  }, [requestedVehicle]);

  useEffect(() => {
    if (requestedPart) {
      setSelectedPartId(requestedPart);
      setFocusNonce((n) => n + 1);
    }
  }, [requestedPart]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const activeSnapshot = detail?.snapshots[snapIdxPos] || null;

  const activeConditions = useMemo(() => {
    if (!detail || !activeSnapshot) return [];
    return detail.conditions.filter((c) => c.snapshot_index === activeSnapshot.snapshot_index);
  }, [detail, activeSnapshot]);

  const sortedConditions = useMemo(() => {
    const rank = { Poor: 0, Moderate: 1, 'No data': 2, Good: 3 };
    return [...activeConditions].sort((a, b) => rank[a.status] - rank[b.status]);
  }, [activeConditions]);

  const selectedCondition = useMemo(
    () => activeConditions.find((c) => c.part_id === selectedPartId) || null,
    [activeConditions, selectedPartId]
  );

  const selectedFaults = useMemo(() => {
    if (!detail || !selectedPartId) return [];
    return detail.faults.filter((f) => f.part_id === selectedPartId);
  }, [detail, selectedPartId]);

  const counts = useMemo(() => {
    const poor = activeConditions.filter((c) => c.status === 'Poor').length;
    const moderate = activeConditions.filter((c) => c.status === 'Moderate').length;
    const good = activeConditions.filter((c) => c.status === 'Good').length;
    const nodata = activeConditions.filter((c) => c.status === 'No data').length;
    const overall: Status = poor > 0 ? 'Poor' : moderate > 0 ? 'Moderate' : good > 0 ? 'Good' : 'No data';
    return { poor, moderate, good, nodata, concerned: poor + moderate, overall };
  }, [activeConditions]);

  const primaryAccident = detail?.accidents[0] || null;

  const handleResetView = () => {
    setPreset('iso');
    setPresetNonce((n) => n + 1);
  };

  const handleZoom = (delta: number) => {
    setZoomCommand((prev) => ({ delta, nonce: (prev?.nonce || 0) + 1 }));
  };

  const handleFullscreen = () => {
    if (!stageRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      stageRef.current.requestFullscreen?.().catch(() => {});
    }
  };

  const handlePdfExport = async () => {
    if (!detail) return;
    setExporting(true);
    try {
      const bundle = await apiGet<ReportBundle>(`/reports/vehicle/${detail.vehicle.vehicle_id}`);
      generatePdfReport(bundle, lang);
    } finally {
      setExporting(false);
    }
  };

  const formatFrDate = (iso?: string | null) => {
    if (!iso) return '—';
    const [y, m, d] = iso.split('-');
    return d && m && y ? `${d}/${m}/${y}` : iso;
  };

  const firstSnapDate = detail?.snapshots[0]?.date;
  const lastSnapDate = detail?.snapshots[detail.snapshots.length - 1]?.date;

  const presets: { key: CameraPreset; label: string }[] = [
    { key: 'front', label: t.explorerPage.views.front },
    { key: 'rear', label: t.explorerPage.views.rear },
    { key: 'top', label: t.explorerPage.views.top },
    { key: 'underside', label: t.explorerPage.views.underside },
    { key: 'interior', label: t.explorerPage.views.interior },
  ];

  const layers: LayerType[] = ['All', 'Mechanical', 'Electronic'];

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-1.5 pb-3 space-y-2.5 lg:h-[calc(100vh-3.75rem)] lg:flex lg:flex-col lg:overflow-hidden">
      {/* === PAGE HEADER ROW === */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        {/* Left: Back Arrow + Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => navigate('/')}
            className="w-8 h-8 rounded-full frost-pill flex items-center justify-center text-[#1e2646] dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Back to Accidents"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#111834] dark:text-white leading-tight">
              {isFr ? 'Vehicle Explorer' : 'Vehicle Explorer'}
            </h1>
            <p className="text-[11.5px] text-[#526085] dark:text-slate-400">
              {isFr
                ? 'Inspectez le véhicule et ses anomalies en détail'
                : 'Inspect the vehicle and its anomalies in detail'}
            </p>
          </div>
        </div>

        {/* Center: Mode Switcher Pill (Vue 3D / Vue 2D / Vue Schéma) */}
        <div className="inline-flex items-center p-1 rounded-full frost-pill gap-0.5">
          {[
            { id: '3d' as ViewMode, label: isFr ? 'Vue 3D' : '3D View' },
            { id: '2d' as ViewMode, label: isFr ? 'Vue 2D' : '2D View' },
            { id: 'schema' as ViewMode, label: isFr ? 'Vue Schéma' : 'Schema' },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setViewMode(m.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                viewMode === m.id
                  ? 'navy-btn'
                  : 'text-[#3a4468] dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Right: Accident / Vehicle Dropdown Pill */}
        <div className="relative inline-flex items-center">
          <Car className="w-4 h-4 text-[#1e2646] dark:text-cyan-400 absolute left-3.5 pointer-events-none" />
          <select
            value={requestedVehicle}
            onChange={(e) => setSearchParams({ vehicle: e.target.value })}
            aria-label={t.explorerPage.selectVehicle}
            className="appearance-none pl-10 pr-9 py-2 rounded-full frost-pill text-xs sm:text-[13px] font-bold text-[#141b38] dark:text-white focus:outline-none cursor-pointer"
          >
            {vehiclesList.map((v) => (
              <option key={v.vehicle_id} value={v.vehicle_id}>
                {v.accident ? v.accident.reference : v.vehicle_id} · {v.make} {v.model}
              </option>
            ))}
          </select>
          <ChevronDown className="w-4 h-4 text-[#526085] absolute right-3 pointer-events-none" />
        </div>
      </div>

      {/* === MAIN HERO STAGE + RIGHT DETAIL CARD === */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch lg:flex-1 lg:min-h-0">
        {/* Center Interactive Stage (col-span-8) */}
        <div
          ref={stageRef}
          className="lg:col-span-8 relative min-h-[340px] lg:min-h-0 flex flex-col justify-between overflow-hidden rounded-[22px]"
        >
          {/* Floating Vehicle Info Pill centered above the car */}
          <div className="relative z-10 flex flex-col items-center gap-2 pt-1 pointer-events-none">
            <div className="pointer-events-auto inline-flex flex-wrap items-center justify-center gap-3 px-4 py-2 rounded-full frost-pill">
              <div className="flex items-center gap-2 text-xs sm:text-[13px]">
                <span className="w-6 h-6 rounded-full bg-[#e4ebf8] dark:bg-slate-800 flex items-center justify-center text-[#1e2646] dark:text-cyan-400">
                  <Car className="w-3.5 h-3.5" />
                </span>
                {detail ? (
                  <>
                    <span className="font-bold text-[#111834] dark:text-white">
                      {detail.vehicle.make} {detail.vehicle.model}
                    </span>
                    <span className="text-[#8894b0]">·</span>
                    <span className="font-medium text-[#3b4668] dark:text-slate-300 tabular-nums">{detail.vehicle.year}</span>
                    <span className="text-[#8894b0]">·</span>
                    <span className="font-medium text-[#3b4668] dark:text-slate-300 tabular-nums">
                      {detail.vehicle.mileage.toLocaleString('fr-FR')} km
                    </span>
                  </>
                ) : (
                  <span className="text-slate-500">{t.common.loading}</span>
                )}
              </div>

              <span className="hidden sm:block h-4 w-px bg-[#cfd7e8] dark:bg-slate-700" />

              <div
                className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                  counts.poor > 0 ? 'text-[#C92E47] dark:text-red-400' : 'text-[#1B7E4E] dark:text-emerald-400'
                }`}
              >
                {counts.poor > 0 ? (
                  <AlertTriangle className="w-3.5 h-3.5" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>
                  {counts.poor === 0
                    ? t.explorerPage.noProblem
                    : `${counts.poor} ${isFr ? 'anomalie(s) détectée(s)' : 'anomalies detected'}`}
                </span>
              </div>
            </div>

            {/* Subtle View Presets & Layer Chips (compact, keeps hero airy!) */}
            {viewMode === '3d' && (
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
                <div className="inline-flex items-center gap-0.5 p-0.5 rounded-full frost-pill text-[11px]">
                  {presets.map((p) => (
                    <button
                      key={p.key}
                      onClick={() => { setPreset(p.key); setPresetNonce((n) => n + 1); }}
                      className={`px-2.5 py-0.5 rounded-full font-medium transition-colors ${
                        preset === p.key
                          ? 'bg-[#212a4f] text-white dark:bg-cyan-500'
                          : 'text-[#495577] dark:text-slate-300 hover:bg-white/70'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setXray((x) => !x)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all ${
                    xray ? 'frost-pill text-[#1e2646] dark:text-cyan-300 ring-1 ring-[#3b66d8]/30' : 'frost-pill text-[#6a7697]'
                  }`}
                >
                  {xray ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  {t.explorerPage.xray}
                </button>
                <button
                  onClick={() => setShowOnlyProblems((s) => !s)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all ${
                    showOnlyProblems
                      ? 'bg-[#FCE4EA] text-[#C92E47] border border-[#f5bac6]'
                      : 'frost-pill text-[#495577] dark:text-slate-300'
                  }`}
                >
                  <Filter className="w-3 h-3" />
                  {t.explorerPage.onlyProblems}
                </button>
              </div>
            )}
          </div>

          {/* Left Vertical Floating Tool Controls */}
          {viewMode === '3d' && (
            <div className="absolute left-3 top-1/2 -translate-y-1/2 z-10 flex flex-col gap-2">
              <button
                onClick={handleResetView}
                className="w-9 h-9 rounded-xl frost-pill flex items-center justify-center text-[#1e2646] dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors"
                title="Reset rotation"
              >
                <RotateCw className="w-4 h-4" />
              </button>
              <div className="flex flex-col rounded-xl frost-pill overflow-hidden divide-y divide-[#e3e9f5] dark:divide-slate-700">
                <button
                  onClick={() => handleZoom(-0.9)}
                  className="w-9 h-9 flex items-center justify-center text-[#1e2646] dark:text-slate-200 hover:bg-white/90 dark:hover:bg-slate-800 transition-colors"
                  title="Zoom in"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleZoom(0.9)}
                  className="w-9 h-9 flex items-center justify-center text-[#1e2646] dark:text-slate-200 hover:bg-white/90 dark:hover:bg-slate-800 transition-colors"
                  title="Zoom out"
                >
                  <Minus className="w-4 h-4" />
                </button>
              </div>
              <button
                onClick={handleFullscreen}
                className="w-9 h-9 rounded-xl frost-pill flex items-center justify-center text-[#1e2646] dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors"
                title="Fullscreen"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          )}

          {/* STAGE BODY: 3D / 2D / Schema */}
          <div className="flex-1 w-full h-full min-h-[340px] relative flex items-center justify-center">
            {loading || !detail ? (
              <div className="text-sm text-[#526085]">{t.common.loading}</div>
            ) : viewMode === '3d' ? (
              <div className="absolute inset-0">
                <VehicleScene
                  conditions={activeConditions}
                  selectedPartId={selectedPartId}
                  onSelectPart={(id) => {
                    setSelectedPartId(id);
                    if (id) setFocusNonce((n) => n + 1);
                  }}
                  xray={xray}
                  showOnlyProblems={showOnlyProblems}
                  activeLayer={activeLayer}
                  preset={preset}
                  presetNonce={presetNonce}
                  focusNonce={focusNonce}
                  zoomCommand={zoomCommand}
                  isDark={theme === 'dark'}
                />
              </div>
            ) : viewMode === '2d' ? (
              /* Interactive Top-Down Blueprint 2D View */
              <div className="w-full h-full flex items-center justify-center p-4">
                <svg viewBox="0 0 480 480" className="w-full max-w-[380px] h-auto drop-shadow-sm">
                  {/* Car outer top-down contour */}
                  <rect x="136" y="42" width="208" height="394" rx="58" fill="#ffffff" fillOpacity="0.65" stroke="#53689b" strokeWidth="2.5" />
                  <rect x="158" y="132" width="164" height="212" rx="28" fill="#e5edf9" fillOpacity="0.7" stroke="#7c90be" strokeWidth="1.5" />
                  <path d="M168 158 L312 158 L296 205 L184 205 Z" fill="#c7d6f2" fillOpacity="0.55" />
                  <path d="M180 302 L300 302 L310 332 L170 332 Z" fill="#c7d6f2" fillOpacity="0.55" />
                  {/* Hotspots */}
                  {activeConditions.map((c) => {
                    const pt = HOTSPOTS_2D[c.part_id];
                    if (!pt) return null;
                    const color = STATUS_COLORS[c.status];
                    const isSel = selectedPartId === c.part_id;
                    return (
                      <g
                        key={c.part_id}
                        transform={`translate(${pt.x}, ${pt.y})`}
                        className="cursor-pointer"
                        onClick={() => setSelectedPartId(c.part_id)}
                      >
                        {(c.status === 'Poor' || isSel) && (
                          <circle r={isSel ? 18 : 15} fill={color} fillOpacity={0.22}>
                            {c.status === 'Poor' && (
                              <animate attributeName="r" values="12;20;12" dur="1.8s" repeatCount="indefinite" />
                            )}
                          </circle>
                        )}
                        <circle
                          r={isSel ? 10 : 8}
                          fill={color}
                          stroke="#ffffff"
                          strokeWidth={isSel ? 3 : 2}
                        />
                        <title>{`${isFr ? c.label_fr : c.label_en} — ${t.status[c.status]}`}</title>
                      </g>
                    );
                  })}
                </svg>
              </div>
            ) : (
              /* Interactive Systems Schema View */
              <div className="w-full h-full p-5 overflow-y-auto">
                <div className="flex items-center gap-1.5 mb-3">
                  {layers.map((layer) => (
                    <button
                      key={layer}
                      onClick={() => setActiveLayer(layer)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                        activeLayer === layer ? 'navy-btn' : 'frost-pill text-[#495577]'
                      }`}
                    >
                      {t.explorerPage.layers[layer]}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {sortedConditions
                    .filter((c) => activeLayer === 'All' || c.layer === activeLayer)
                    .map((c) => (
                      <button
                        key={c.part_id}
                        onClick={() => setSelectedPartId(c.part_id)}
                        className={`p-3 rounded-2xl text-left transition-all border ${
                          selectedPartId === c.part_id
                            ? 'bg-white dark:bg-slate-800 border-[#2e5ad8] shadow-md'
                            : 'frost-card hover:-translate-y-0.5'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#6a7697]">
                            {t.systems[c.system] || c.system}
                          </span>
                          <StatusBadge status={c.status} size="sm" />
                        </div>
                        <div className="text-xs font-bold text-[#111834] dark:text-white truncate">
                          {isFr ? c.label_fr : c.label_en}
                        </div>
                        <div className="text-[11px] text-[#5c6887] dark:text-slate-400 font-mono mt-1">
                          {c.measured_value && c.measured_value !== '—' ? `${c.measured_value} ${c.unit || ''}` : '—'}
                        </div>
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>

          {/* Bottom 360° Indicator Cue */}
          {viewMode === '3d' && (
            <div className="relative z-10 flex items-center justify-center gap-3 pb-2 pointer-events-none select-none">
              <span className="text-xs text-[#6e7b9c]">←</span>
              <span className="h-px w-16 sm:w-28 bg-gradient-to-r from-[#8fa2c9]/60 to-transparent" />
              <span className="text-xs font-semibold tracking-wider text-[#3b476b] dark:text-slate-300">360°</span>
              <span className="h-px w-16 sm:w-28 bg-gradient-to-l from-[#8fa2c9]/60 to-transparent" />
              <span className="text-xs text-[#6e7b9c]">→</span>
            </div>
          )}
        </div>

        {/* Right Frosted Detail Card (`Détail de la pièce`) (col-span-4) */}
        <aside className="lg:col-span-4 rounded-[22px] frost-card p-4 flex flex-col justify-between gap-2.5 overflow-y-auto animate-panel-in">
          {selectedCondition ? (
            <>
              {/* Header */}
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#e6ecf6] dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                        selectedCondition.status === 'Poor'
                          ? 'bg-[#FCE6EB] text-[#DC354E]'
                          : selectedCondition.status === 'Moderate'
                            ? 'bg-[#FEF3DF] text-[#D97706]'
                            : 'bg-[#E3F5EA] text-[#15803D]'
                      }`}
                    >
                      {selectedCondition.status === 'Poor' ? (
                        <AlertTriangle className="w-4 h-4" />
                      ) : selectedCondition.status === 'Moderate' ? (
                        <AlertTriangle className="w-4 h-4" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                    </span>
                    <h2 className="text-[15.5px] font-bold text-[#111834] dark:text-white">
                      {isFr ? 'Détail de la pièce' : 'Part Detail'}
                    </h2>
                  </div>
                  <button
                    onClick={() => setSelectedPartId(null)}
                    className="w-7 h-7 rounded-full bg-[#eef2fa] dark:bg-slate-800 flex items-center justify-center text-[#434e70] dark:text-slate-300 hover:bg-[#dfe6f5]"
                    aria-label="Browse all parts"
                    title={isFr ? 'Voir toutes les pièces' : 'View all parts'}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Part Thumbnail + Title + Status + Description */}
                <div className="flex items-start gap-4">
                  <PartThumbnail condition={selectedCondition} />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <h3 className="text-base font-extrabold text-[#111834] dark:text-white leading-snug">
                      {isFr ? selectedCondition.label_fr : selectedCondition.label_en}
                    </h3>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        selectedCondition.status === 'Poor'
                          ? 'bg-[#FCE4EA] text-[#D12C45]'
                          : selectedCondition.status === 'Moderate'
                            ? 'bg-[#FEF3DF] text-[#B45309]'
                            : selectedCondition.status === 'Good'
                              ? 'bg-[#E3F5EA] text-[#15803D]'
                              : 'bg-[#EDF1F8] text-[#52607D]'
                      }`}
                    >
                      {selectedCondition.status === 'Poor'
                        ? (isFr ? 'En anomalie' : 'Fault detected')
                        : t.status[selectedCondition.status]}
                    </span>
                    <p className="text-[12px] text-[#465273] dark:text-slate-300 leading-relaxed pt-0.5">
                      {isFr ? selectedCondition.notes_fr : selectedCondition.notes_en}
                    </p>
                  </div>
                </div>

                {/* Clean Info Rows */}
                <div className="space-y-2.5 pt-2 border-t border-[#e6ecf6] dark:border-slate-800 text-[12.5px]">
                  <div className="flex items-start justify-between gap-3">
                    <span className="inline-flex items-center gap-2 text-[#465273] dark:text-slate-400 shrink-0">
                      <Zap className="w-3.5 h-3.5 text-[#3b4668] dark:text-cyan-400" />
                      {isFr ? 'Codes défauts' : 'Fault codes'}
                    </span>
                    <span className="font-bold font-mono text-[#111834] dark:text-white text-right">
                      {selectedFaults.length ? selectedFaults.map((f) => f.code).join(', ') : '—'}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <span className="inline-flex items-center gap-2 text-[#465273] dark:text-slate-400 shrink-0">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#3b4668] dark:text-cyan-400" />
                      {isFr ? 'Dernier entretien' : 'Last service'}
                    </span>
                    <span className="font-semibold text-[#111834] dark:text-white tabular-nums">
                      {formatFrDate(selectedCondition.last_service_date || selectedCondition.inspection_date)}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <span className="inline-flex items-center gap-2 text-[#465273] dark:text-slate-400 shrink-0">
                      <Info className="w-3.5 h-3.5 text-[#3b4668] dark:text-cyan-400" />
                      {isFr ? 'Impact possible' : 'Possible impact'}
                    </span>
                    <span className="font-semibold text-[#111834] dark:text-slate-100 text-right leading-snug max-w-[190px]">
                      {isFr ? selectedCondition.possible_effect_fr.split('(')[0].trim() : selectedCondition.possible_effect_en.split('(')[0].trim()}
                    </span>
                  </div>

                  {selectedCondition.metrics.length > 0 && (
                    <div className="pt-2 flex flex-wrap gap-1.5">
                      {selectedCondition.metrics.map((m, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#eef2fa] dark:bg-slate-800 text-[11px] font-medium text-[#2c3556] dark:text-slate-200"
                        >
                          <span className="text-[#6a7697]">{isFr ? m.label_fr : m.label_en}:</span>
                          <span className="font-mono font-bold">{m.value} {m.unit}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1 text-[11px] text-[#6a7697]">
                    <span>{t.origins[selectedCondition.source_origin] || selectedCondition.source_origin}</span>
                    <ReliabilityBadge reliability={selectedCondition.reliability} />
                  </div>
                </div>
              </div>

              {/* Embedded Time Slider (`État du véhicule dans le temps`) */}
              {detail && detail.snapshots.length > 0 && (
                <div className="pt-3.5 border-t border-[#e6ecf6] dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#1e2646] dark:text-white">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#344068] dark:text-cyan-400" />
                      {isFr ? 'État du véhicule dans le temps' : 'Vehicle state over time'}
                    </span>
                    <span className="font-mono text-[11px] text-[#2e5ad8] dark:text-cyan-400">
                      {formatFrDate(activeSnapshot?.date)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={detail.snapshots.length - 1}
                    step={1}
                    value={snapIdxPos}
                    onChange={(e) => setSnapIdxPos(Number(e.target.value))}
                    className="time-slider w-full bg-[#cfd7ea] dark:bg-slate-700"
                  />
                  <div className="flex items-center justify-between text-[11px] text-[#5c6887] dark:text-slate-400 tabular-nums font-medium">
                    <span>{formatFrDate(firstSnapDate)}</span>
                    <span>{formatFrDate(lastSnapDate)}</span>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Browse All 17 Parts List */
            <div className="flex flex-col h-full max-h-[440px]">
              <div className="pb-3 mb-2 border-b border-[#e6ecf6] dark:border-slate-800 flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#111834] dark:text-white">
                  {t.explorerPage.panelOverview} ({activeConditions.length})
                </h2>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-[#edf1f9] dark:divide-slate-800/70 pr-1">
                {sortedConditions.map((c) => (
                  <button
                    key={c.part_id}
                    onClick={() => { setSelectedPartId(c.part_id); setFocusNonce((n) => n + 1); }}
                    className="w-full py-2.5 px-2 flex items-center justify-between gap-2 text-left rounded-lg hover:bg-white/70 dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#111834] dark:text-white truncate">
                        {isFr ? c.label_fr : c.label_en}
                      </div>
                      <div className="text-[11px] text-[#6a7697]">{t.systems[c.system] || c.system}</div>
                    </div>
                    <StatusBadge status={c.status} size="sm" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* === BOTTOM VEHICLE TECHNICAL & EXPORT STRIP (unique to Explorer) === */}
      {detail && (
        <div className="rounded-2xl frost-card px-4 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            <div>
              <span className="text-[#6a7697] dark:text-slate-400 mr-1.5">{isFr ? 'Immat.' : 'Plate'}:</span>
              <span className="font-mono font-bold text-[#111834] dark:text-white">{detail.vehicle.plate_number}</span>
            </div>
            <div>
              <span className="text-[#6a7697] dark:text-slate-400 mr-1.5">Motorisation:</span>
              <span className="font-semibold text-[#111834] dark:text-white">{detail.vehicle.engine_type} · {detail.vehicle.power}</span>
            </div>
            <div>
              <span className="text-[#6a7697] dark:text-slate-400 mr-1.5">{isFr ? 'Boîte' : 'Trans.'}:</span>
              <span className="font-semibold text-[#111834] dark:text-white">{detail.vehicle.transmission}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-[#FCE4EA] text-[#D12C45] font-bold">{counts.poor} {t.status.Poor}</span>
              <span className="px-2 py-0.5 rounded-full bg-[#FEF3DF] text-[#B45309] font-bold">{counts.moderate} {t.status.Moderate}</span>
              <span className="px-2 py-0.5 rounded-full bg-[#E3F5EA] text-[#15803D] font-bold">{counts.good} {t.status.Good}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {primaryAccident && (
              <span className="text-[11px] font-mono font-semibold text-[#526085] dark:text-slate-400 mr-1">
                {primaryAccident.reference}
              </span>
            )}
            <button
              onClick={handlePdfExport}
              disabled={!detail || exporting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full navy-btn text-xs font-semibold transition-all disabled:opacity-50"
            >
              <FileText className="w-3.5 h-3.5" />
              {t.common.exportPdf}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
