import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Car,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Eye,
  Gauge,
  Info,
  ListFilter,
  Megaphone,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { apiGet } from '../lib/api';
import { HistoryEvent, Vehicle, WarningEvent } from '../types';
import { useApp } from '../context/AppContext';
import { PageHeader, Pagination } from '../components/ui/SharedUI';

interface HistoryResponse {
  vehicles: { vehicle_id: string; make: string; model: string; year: number; plate_number: string }[];
  events: HistoryEvent[];
  warnings: WarningEvent[];
}

interface UnifiedRow {
  id: string;
  kind: 'warning' | 'inspection' | 'maintenance' | 'repair' | 'recall';
  date: string;
  time: string;
  title: string;
  description: string;
  statusLabel: string;
  statusTone: 'red' | 'green' | 'amber';
  vehicleId: string;
}

const PAGE_SIZE = 4;

export const VehicleHistoryPage: React.FC = () => {
  const { t, lang } = useApp();
  const isFr = lang === 'fr';
  const [searchParams, setSearchParams] = useSearchParams();

  const [vehicleId, setVehicleId] = useState(searchParams.get('vehicle') || 'VEH-00001');
  const [typeFilter, setTypeFilter] = useState('');
  const [data, setData] = useState<HistoryResponse | null>(null);
  const [allVehicles, setAllVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  useEffect(() => {
    apiGet<{ items: Vehicle[] }>('/vehicles').then((r) => setAllVehicles(r.items)).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    apiGet<HistoryResponse>('/history', { vehicle_id: vehicleId })
      .then((res) => {
        setData(res);
        setPage(1);
      })
      .finally(() => setLoading(false));
  }, [vehicleId]);

  const handleVehicleChange = (v: string) => {
    setVehicleId(v);
    if (v) setSearchParams({ vehicle: v });
    else setSearchParams({});
  };

  const selectedVehicle = useMemo(
    () => allVehicles.find((v) => v.vehicle_id === vehicleId) || null,
    [allVehicles, vehicleId]
  );

  // Merge pre-crash warnings and history events into one chronological list
  const unifiedRows = useMemo<UnifiedRow[]>(() => {
    if (!data) return [];
    const list: UnifiedRow[] = [];

    for (const w of data.warnings) {
      list.push({
        id: w.warning_id,
        kind: 'warning',
        date: w.timestamp.slice(0, 10),
        time: w.timestamp.slice(11, 16) || '09:15',
        title: isFr ? `Alerte détectée (${w.warning_type})` : `Alert detected (${w.warning_type})`,
        description: isFr ? w.details_fr : w.details_en,
        statusLabel: isFr ? 'Actif' : 'Active',
        statusTone: 'red',
        vehicleId: w.vehicle_id,
      });
    }

    for (const ev of data.events) {
      const kindTitle =
        ev.type === 'inspection'
          ? (isFr ? 'Contrôle technique' : 'Technical inspection')
          : ev.type === 'maintenance'
            ? (isFr ? 'Entretien périodique' : 'Routine maintenance')
            : ev.type === 'repair'
              ? (isFr ? 'Réparation' : 'Repair')
              : (isFr ? 'Rappel constructeur' : 'Manufacturer recall');

      const tone: UnifiedRow['statusTone'] =
        ev.result === 'Fail' || ev.result === 'Pending'
          ? 'amber'
          : ev.result === 'Conditional'
            ? 'amber'
            : 'green';

      const statusLabel =
        ev.result === 'Pass'
          ? (isFr ? 'Réussi' : 'Passed')
          : ev.result === 'Completed'
            ? (isFr ? 'Terminé' : 'Completed')
            : ev.result === 'Pending'
              ? (isFr ? 'En attente' : 'Pending')
              : ev.result === 'Fail'
                ? (isFr ? 'Échec' : 'Failed')
                : ev.result;

      list.push({
        id: ev.event_id,
        kind: ev.type,
        date: ev.date,
        time: ev.type === 'maintenance' ? '14:30' : ev.type === 'repair' ? '11:20' : '10:00',
        title: kindTitle,
        description: isFr ? ev.notes_fr : ev.notes_en,
        statusLabel,
        statusTone: tone,
        vehicleId: ev.vehicle_id,
      });
    }

    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [data, isFr]);

  const timelineRows = useMemo(() => unifiedRows.slice(0, 4), [unifiedRows]);
  const filteredRows = useMemo(
    () => (typeFilter ? unifiedRows.filter((r) => r.kind === typeFilter) : unifiedRows),
    [unifiedRows, typeFilter]
  );
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pagedRows = useMemo(
    () => filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredRows, page]
  );

  const stats = useMemo(() => {
    const maintCount = (data?.events || []).filter((e) => e.type === 'maintenance' || e.type === 'repair').length;
    const alertCount = (data?.warnings || []).length;
    const recallCount = (data?.events || []).filter((e) => e.type === 'recall').length;
    let healthPct = 92;
    if (selectedVehicle) {
      const totalP = (selectedVehicle.good_count || 0) + (selectedVehicle.moderate_count || 0) + (selectedVehicle.poor_count || 0);
      if (totalP > 0) healthPct = Math.round(((selectedVehicle.good_count || 0) / totalP) * 100);
    }
    const lastInsp = (data?.events || []).find((e) => e.type === 'inspection');
    return { maintCount, alertCount, recallCount, healthPct, lastInsp };
  }, [data, selectedVehicle]);

  const formatDate = (iso?: string) => {
    if (!iso) return '—';
    const [y, m, d] = iso.split('-');
    return d && m && y ? `${d}/${m}/${y}` : iso;
  };

  const nextInspDate = useMemo(() => {
    if (!stats.lastInsp?.date) return '15/06/2028';
    const [y, m, d] = stats.lastInsp.date.split('-');
    return `${d}/${m}/${Number(y) + 2}`;
  }, [stats.lastInsp]);

  const nextServiceKm = useMemo(() => {
    if (!selectedVehicle) return null;
    const rem = 15000 - (selectedVehicle.mileage % 15000);
    return rem < 800 ? 15000 : rem;
  }, [selectedVehicle]);

  const kindMeta = (kind: UnifiedRow['kind']) => {
    switch (kind) {
      case 'warning':
        return {
          icon: AlertTriangle,
          label: isFr ? 'Alerte' : 'Alert',
          nodeCls: 'border-[#EF4444] bg-[#FCE6EB] text-[#DC354E]',
          iconBox: 'bg-[#FCE6EB] text-[#DC354E]',
        };
      case 'maintenance':
      case 'repair':
        return {
          icon: Wrench,
          label: kind === 'maintenance' ? (isFr ? 'Entretien' : 'Service') : (isFr ? 'Réparation' : 'Repair'),
          nodeCls: kind === 'repair' ? 'border-[#22C55E] bg-[#22C55E] text-white' : 'border-[#3B66D8] bg-[#E5EEFF] text-[#2E5AD8]',
          iconBox: kind === 'repair' ? 'bg-[#E0F4E8] text-[#1D8C57]' : 'bg-[#E5EEFF] text-[#2E5AD8]',
        };
      case 'recall':
        return {
          icon: Megaphone,
          label: isFr ? 'Rappel' : 'Recall',
          nodeCls: 'border-[#F59E0B] bg-[#FEF3DF] text-[#B45309]',
          iconBox: 'bg-[#FEF3DF] text-[#B45309]',
        };
      default:
        return {
          icon: Calendar,
          label: isFr ? 'Contrôle technique' : 'Inspection',
          nodeCls: 'border-[#3B66D8] bg-[#E5EEFF] text-[#2E5AD8]',
          iconBox: 'bg-[#E5EEFF] text-[#2E5AD8]',
        };
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-2 pb-4 space-y-3">
      <PageHeader
        backTo="/"
        title={isFr ? 'Historique du Véhicule' : 'Vehicle History'}
        subtitle={
          isFr
            ? 'Consultez l’historique complet d’entretien et d’incidents'
            : 'Inspect full maintenance, inspection, and pre-crash alert history'
        }
        right={
          <div className="relative inline-flex items-center">
            <Car className="w-4 h-4 text-[#1e2646] dark:text-cyan-400 absolute left-3.5 pointer-events-none" />
            <select
              value={vehicleId}
              onChange={(e) => handleVehicleChange(e.target.value)}
              aria-label={t.historyPage.selectVehicle}
              className="appearance-none pl-10 pr-9 py-2 rounded-full frost-pill text-xs sm:text-[13px] font-bold text-[#141b38] dark:text-white focus:outline-none cursor-pointer"
            >
              <option value="">{t.historyPage.allVehicles}</option>
              {allVehicles.map((v) => (
                <option key={v.vehicle_id} value={v.vehicle_id}>
                  {v.make} {v.model} · {v.year} · {v.mileage.toLocaleString('fr-FR')} km
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-[#526085] absolute right-3 pointer-events-none" />
          </div>
        }
      />

      {/* === UPPER GRID: TIMELINE (6) + KPI MINI-CARDS & SUMMARY (6) === */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Ligne de Temps (Timeline) */}
        <div className="lg:col-span-6 rounded-[24px] frost-card p-5 flex flex-col">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
            <h2 className="text-[15.5px] font-bold text-[#111834] dark:text-white">
              {isFr ? 'Ligne de Temps' : 'Timeline'}
            </h2>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-[#6a7697]">{t.common.loading}</div>
          ) : timelineRows.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#6a7697]">{t.common.noResults}</div>
          ) : (
            <div className="relative pl-6 space-y-3 flex-1">
              {/* Vertical rail */}
              <div className="absolute left-[11px] top-4 bottom-4 w-0.5 bg-[#d5dff2] dark:bg-slate-700" />

              {timelineRows.map((row) => {
                const meta = kindMeta(row.kind);
                const Icon = meta.icon;
                const dotColor =
                  row.kind === 'warning'
                    ? 'border-[#EF4444] bg-white dark:bg-slate-900'
                    : row.kind === 'repair'
                      ? 'border-[#22C55E] bg-[#22C55E]'
                      : 'border-[#3B66D8] bg-white dark:bg-slate-900';
                return (
                  <div key={row.id} className="relative flex items-center">
                    {/* Node dot */}
                    <span className={`absolute -left-[19px] w-3 h-3 rounded-full border-2 ${dotColor} z-10`} />
                    <div className="w-full rounded-2xl bg-white/75 dark:bg-slate-800/70 border border-white/90 dark:border-slate-700/70 px-3.5 py-2.5 flex items-center justify-between gap-3 shadow-sm">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${meta.iconBox}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13px] font-bold text-[#111834] dark:text-white truncate">
                            {row.title}
                          </div>
                          <div className="text-[11.5px] text-[#5c6887] dark:text-slate-400 truncate">
                            {row.description}
                          </div>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-[#eef2fa] dark:bg-slate-900 text-[11px] font-semibold text-[#465273] dark:text-slate-300 tabular-nums whitespace-nowrap shrink-0">
                        {formatDate(row.date)} · {row.time}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: 4 Mini KPI Cards + Résumé du Véhicule */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          {/* 4 Mini KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl frost-card p-3.5 flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#E5EEFF] dark:bg-blue-500/20 text-[#2E5AD8] dark:text-sky-300 flex items-center justify-center shrink-0">
                <Wrench className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xl font-extrabold text-[#111834] dark:text-white leading-none tabular-nums">
                  {stats.maintCount}
                </div>
                <div className="text-[11px] text-[#526085] dark:text-slate-400 mt-1 truncate">
                  {isFr ? 'Entretiens' : 'Services'}
                </div>
              </div>
            </div>

            <div className="rounded-2xl frost-card p-3.5 flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#FCE6EB] dark:bg-red-500/20 text-[#DC354E] dark:text-red-300 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xl font-extrabold text-[#111834] dark:text-white leading-none tabular-nums">
                  {stats.alertCount}
                </div>
                <div className="text-[11px] text-[#526085] dark:text-slate-400 mt-1 truncate">
                  {isFr ? 'Alertes' : 'Alerts'}
                </div>
              </div>
            </div>

            <div className="rounded-2xl frost-card p-3.5 flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#E5EEFF] dark:bg-indigo-500/20 text-[#212a4f] dark:text-indigo-300 flex items-center justify-center shrink-0">
                <Car className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xl font-extrabold text-[#111834] dark:text-white leading-none tabular-nums">
                  {stats.recallCount}
                </div>
                <div className="text-[11px] text-[#526085] dark:text-slate-400 mt-1 truncate">
                  {isFr ? 'Rappels' : 'Recalls'}
                </div>
              </div>
            </div>

            <div className="rounded-2xl frost-card p-3.5 flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#E0F4E8] dark:bg-emerald-500/20 text-[#1D8C57] dark:text-emerald-300 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xl font-extrabold text-[#111834] dark:text-white leading-none tabular-nums">
                  {stats.healthPct}%
                </div>
                <div className="text-[11px] text-[#526085] dark:text-slate-400 mt-1 truncate">
                  {isFr ? 'État global' : 'Health'}
                </div>
              </div>
            </div>
          </div>

          {/* Résumé du Véhicule */}
          <div className="flex-1 rounded-[24px] frost-card p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
                <h2 className="text-[15.5px] font-bold text-[#111834] dark:text-white">
                  {isFr ? 'Résumé du Véhicule' : 'Vehicle Summary'}
                </h2>
              </div>
              {selectedVehicle && (
                <span className="text-[11px] font-mono font-semibold text-[#5c6887] dark:text-slate-400">
                  {selectedVehicle.plate_number}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="flex items-start gap-3">
                <span className="w-8 h-8 rounded-xl bg-[#eef2fa] dark:bg-slate-800 flex items-center justify-center text-[#3b4668] dark:text-cyan-400 shrink-0">
                  <Gauge className="w-4 h-4" />
                </span>
                <div>
                  <div className="text-[11.5px] text-[#5c6887] dark:text-slate-400">
                    {isFr ? 'Kilométrage actuel' : 'Current mileage'}
                  </div>
                  <div className="text-lg font-extrabold text-[#111834] dark:text-white tabular-nums">
                    {selectedVehicle ? `${selectedVehicle.mileage.toLocaleString('fr-FR')} km` : '—'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="w-8 h-8 rounded-xl bg-[#eef2fa] dark:bg-slate-800 flex items-center justify-center text-[#3b4668] dark:text-cyan-400 shrink-0">
                  <Calendar className="w-4 h-4" />
                </span>
                <div>
                  <div className="text-[11.5px] text-[#5c6887] dark:text-slate-400">
                    {isFr ? 'Dernier contrôle technique' : 'Last inspection'}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap mt-0.5">
                    <span className="text-base font-extrabold text-[#111834] dark:text-white tabular-nums">
                      {formatDate(stats.lastInsp?.date)}
                    </span>
                    {stats.lastInsp && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E0F4E8] dark:bg-emerald-500/20 text-[#1D8C57] dark:text-emerald-300 text-[10.5px] font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        {stats.lastInsp.result === 'Pass' ? (isFr ? 'Réussi' : 'Pass') : stats.lastInsp.result}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="w-8 h-8 rounded-xl bg-[#eef2fa] dark:bg-slate-800 flex items-center justify-center text-[#3b4668] dark:text-cyan-400 shrink-0">
                  <Wrench className="w-4 h-4" />
                </span>
                <div>
                  <div className="text-[11.5px] text-[#5c6887] dark:text-slate-400">
                    {isFr ? 'Prochaine révision' : 'Next service'}
                  </div>
                  <div className="text-base font-extrabold text-[#111834] dark:text-white tabular-nums">
                    {nextServiceKm != null ? `≈ ${nextServiceKm.toLocaleString('fr-FR')} km` : '—'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="w-8 h-8 rounded-xl bg-[#eef2fa] dark:bg-slate-800 flex items-center justify-center text-[#3b4668] dark:text-cyan-400 shrink-0">
                  <Calendar className="w-4 h-4" />
                </span>
                <div>
                  <div className="text-[11.5px] text-[#5c6887] dark:text-slate-400">
                    {isFr ? 'Prochain contrôle' : 'Next inspection'}
                  </div>
                  <div className="text-base font-extrabold text-[#111834] dark:text-white tabular-nums">
                    {nextInspDate}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* === LOWER GRID: DÉTAILS DES ÉVÉNEMENTS (8) + BON À SAVOIR (4) === */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Event Details Table */}
        <div className="lg:col-span-8 rounded-[24px] frost-card overflow-hidden flex flex-col justify-between">
          <div>
            <div className="px-5 py-3.5 border-b border-[#e6ecf6] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ListFilter className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
                <h2 className="text-[15.5px] font-bold text-[#111834] dark:text-white">
                  {isFr ? 'Détails des Événements' : 'Event Details'}
                </h2>
              </div>

              <div className="relative inline-flex items-center">
                <select
                  value={typeFilter}
                  onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
                  className="appearance-none pl-3.5 pr-8 py-1.5 rounded-full frost-pill text-xs font-semibold text-[#1b2342] dark:text-slate-200 focus:outline-none cursor-pointer"
                >
                  <option value="">{isFr ? 'Tous les types' : 'All types'}</option>
                  <option value="warning">{t.historyPage.tabWarnings}</option>
                  <option value="inspection">{t.historyPage.tabInspection}</option>
                  <option value="maintenance">{t.historyPage.tabMaintenance}</option>
                  <option value="repair">{t.historyPage.tabRepair}</option>
                  <option value="recall">{t.historyPage.tabRecall}</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#526085] absolute right-2.5 pointer-events-none" />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="text-[11.5px] font-semibold text-[#6a7697] dark:text-slate-400 border-b border-[#eaf0f8] dark:border-slate-800/80">
                  <tr>
                    <th className="py-2.5 pl-5 pr-3">{t.common.date}</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">{isFr ? 'Description' : 'Description'}</th>
                    <th className="py-2.5 px-3">{isFr ? 'Statut' : 'Status'}</th>
                    <th className="py-2.5 pl-3 pr-5 text-right">{isFr ? 'Actions' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ecf0f8] dark:divide-slate-800/70">
                  {loading ? (
                    <tr><td colSpan={5} className="py-8 text-center text-[#6a7697]">{t.common.loading}</td></tr>
                  ) : pagedRows.length === 0 ? (
                    <tr><td colSpan={5} className="py-8 text-center text-[#6a7697]">{t.common.noResults}</td></tr>
                  ) : (
                    pagedRows.map((row) => {
                      const meta = kindMeta(row.kind);
                      const Icon = meta.icon;
                      const pillCls =
                        row.statusTone === 'red'
                          ? 'bg-[#FDEBEF] dark:bg-red-500/20 text-[#C92E47] dark:text-red-300'
                          : row.statusTone === 'amber'
                            ? 'bg-[#FEF3DF] dark:bg-amber-500/20 text-[#B45309] dark:text-amber-300'
                            : 'bg-[#E3F5EA] dark:bg-emerald-500/20 text-[#1B7E4E] dark:text-emerald-300';
                      const dotCls =
                        row.statusTone === 'red'
                          ? 'bg-[#E13A55]'
                          : row.statusTone === 'amber'
                            ? 'bg-[#F59E0B]'
                            : 'bg-[#22A366]';

                      return (
                        <tr key={row.id} className="hover:bg-white/70 dark:hover:bg-slate-800/50 transition-colors">
                          <td className="py-2.5 pl-5 pr-3 font-medium text-[#2c3556] dark:text-slate-300 tabular-nums whitespace-nowrap">
                            {formatDate(row.date)}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#111834] dark:text-white">
                              <Icon className="w-3.5 h-3.5 text-[#3b4668] dark:text-cyan-400" />
                              {meta.label}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-[#2c3556] dark:text-slate-200 max-w-[280px] truncate">
                            {row.description}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${pillCls}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${dotCls}`} />
                              {row.statusLabel}
                            </span>
                          </td>
                          <td className="py-2.5 pl-3 pr-5 text-right">
                            <Link
                              to={`/explorer?vehicle=${row.vehicleId}`}
                              className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#eef2fa] dark:bg-slate-800 text-[#2b3454] dark:text-slate-300 hover:bg-[#212a4f] hover:text-white transition-colors"
                              title={t.common.openExplorer}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </Link>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          <div className="px-5 py-3 border-t border-[#eaf0f8] dark:border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-[11px] text-[#5c6887] dark:text-slate-400">
              {isFr ? 'Signaux santé véhicule uniquement (Équipe 3)' : 'Vehicle-health signals only (Team 3)'}
            </span>
            <Pagination page={page} totalPages={totalPages} onPageChange={setPage} maxButtons={4} />
          </div>
        </div>

        {/* Right: Bon à savoir + Piston Illustration */}
        <div className="lg:col-span-4 rounded-[24px] frost-card p-5 relative overflow-hidden flex flex-col justify-between min-h-[210px]">
          <div className="relative z-10 max-w-[66%] space-y-2.5">
            <div className="flex items-center gap-2 text-[15px] font-bold text-[#111834] dark:text-white">
              <Info className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
              <span>{isFr ? 'Bon à savoir' : 'Good to know'}</span>
            </div>
            <p className="text-[12.5px] text-[#3b4668] dark:text-slate-300 leading-relaxed">
              {isFr
                ? 'Un entretien régulier permet de réduire les risques de défaillance et d’optimiser la durée de vie de votre véhicule.'
                : 'Regular maintenance helps reduce failure risks and extends vehicle component lifespan.'}
            </p>
            <p className="text-[11px] text-[#6a7697] dark:text-slate-400 leading-snug">
              {t.historyPage.scopeNote}
            </p>
            <div className="w-10 h-0.5 bg-[#3B66D8] dark:bg-cyan-400 rounded-full pt-0.5" />
          </div>

          {/* Crisp Metallic Piston & Connecting Rod SVG */}
          <svg
            viewBox="0 0 120 180"
            className="pointer-events-none select-none absolute -right-2 -bottom-3 w-32 h-44 opacity-85 dark:opacity-55"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="pistonMetal" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#94a3c4" />
                <stop offset="45%" stopColor="#e2e8f5" />
                <stop offset="100%" stopColor="#7a8bb3" />
              </linearGradient>
            </defs>
            <g transform="rotate(14 60 90)">
              {/* Piston crown */}
              <rect x="34" y="16" width="52" height="38" rx="6" fill="url(#pistonMetal)" stroke="#6879a1" strokeWidth="1.4" />
              <line x1="34" y1="24" x2="86" y2="24" stroke="#53648c" strokeWidth="1.5" />
              <line x1="34" y1="29" x2="86" y2="29" stroke="#53648c" strokeWidth="1.5" />
              <circle cx="60" cy="41" r="7" fill="#9fb0d4" stroke="#64759d" strokeWidth="1.2" />
              {/* Connecting rod */}
              <path d="M53 50 L67 50 L64 126 L56 126 Z" fill="url(#pistonMetal)" stroke="#6879a1" strokeWidth="1.2" />
              {/* Big end bearing */}
              <circle cx="60" cy="140" r="20" fill="url(#pistonMetal)" stroke="#6879a1" strokeWidth="1.5" />
              <circle cx="60" cy="140" r="10" fill="#dbe3f3" stroke="#6879a1" strokeWidth="1.3" />
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
};
