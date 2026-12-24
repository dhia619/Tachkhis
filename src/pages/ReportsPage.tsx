import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Calendar,
  Car,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  Eye,
  FileText,
  Info,
  LayoutGrid,
  MoreHorizontal,
  Play,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import { apiGet, getCsvExportUrl } from '../lib/api';
import { Accident, ReportBundle, Vehicle } from '../types';
import { useApp } from '../context/AppContext';
import { generatePdfReport } from '../utils/pdfReport';
import { Pagination } from '../components/ui/SharedUI';

interface RecentReportItem {
  id: string;
  name: string;
  format: 'PDF' | 'CSV';
  type: 'Accidents' | 'Flotte' | 'Sécurité' | 'Analyse';
  period: string;
  generatedAt: string;
  reportType?: 'accident' | 'vehicle';
  targetId?: string;
  csvTable?: string;
}

const PAGE_SIZE = 4;

export const ReportsPage: React.FC = () => {
  const { t, lang } = useApp();
  const isFr = lang === 'fr';
  const navigate = useNavigate();

  const [reportType, setReportType] = useState<'accident' | 'vehicle'>('accident');
  const [accidents, setAccidents] = useState<Accident[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [targetId, setTargetId] = useState('');
  const [outputFormat, setOutputFormat] = useState<'pdf' | 'csv'>('pdf');
  const [preview, setPreview] = useState<ReportBundle | null>(null);
  const [generating, setGenerating] = useState(false);
  const [showAllSections, setShowAllSections] = useState(false);
  const [page, setPage] = useState(1);

  const [recentReports, setRecentReports] = useState<RecentReportItem[]>([
    {
      id: 'rec-1',
      name: 'Tachkhis_SIM-2024-00001_VEH-00001.pdf',
      format: 'PDF',
      type: 'Accidents',
      period: '2024',
      generatedAt: 'Modèle prêt',
      reportType: 'accident',
      targetId: 'ACC-00001',
    },
    {
      id: 'rec-2',
      name: 'tachkhis_vehicles_flotte.csv',
      format: 'CSV',
      type: 'Flotte',
      period: '2013 – 2023',
      generatedAt: 'Export SQLite',
      csvTable: 'vehicles',
    },
    {
      id: 'rec-3',
      name: 'Tachkhis_VEH-00002_Securite.pdf',
      format: 'PDF',
      type: 'Sécurité',
      period: '2025',
      generatedAt: 'Modèle prêt',
      reportType: 'vehicle',
      targetId: 'VEH-00002',
    },
    {
      id: 'rec-4',
      name: 'tachkhis_fault_codes_OBD2.csv',
      format: 'CSV',
      type: 'Analyse',
      period: 'OBD-II',
      generatedAt: 'Export SQLite',
      csvTable: 'fault_codes',
    },
  ]);

  useEffect(() => {
    apiGet<{ items: Accident[] }>('/accidents').then((r) => {
      setAccidents(r.items);
      if (reportType === 'accident' && r.items[0] && !targetId) setTargetId(r.items[0].accident_id);
    });
    apiGet<{ items: Vehicle[] }>('/vehicles').then((r) => {
      setVehicles(r.items);
    });
  }, []);

  useEffect(() => {
    if (reportType === 'accident' && accidents[0]) {
      setTargetId(accidents[0].accident_id);
    } else if (reportType === 'vehicle' && vehicles[0]) {
      setTargetId(vehicles[0].vehicle_id);
    }
  }, [reportType]);

  useEffect(() => {
    if (!targetId) return;
    apiGet<ReportBundle>(`/reports/${reportType}/${targetId}`).then(setPreview).catch(() => setPreview(null));
  }, [reportType, targetId]);

  const handleGenerate = async (customBundle?: ReportBundle, labelType: RecentReportItem['type'] = 'Accidents') => {
    if (outputFormat === 'csv' && !customBundle) {
      const table = reportType === 'accident' ? 'accidents' : 'vehicles';
      window.location.href = getCsvExportUrl(table);
      return;
    }
    const b = customBundle || preview;
    if (!b) return;
    setGenerating(true);
    try {
      generatePdfReport(b, lang);
      const now = new Date();
      const stamp = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} · ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const fname = b.accident
        ? `Tachkhis_${b.accident.reference}_${b.vehicle.vehicle_id}.pdf`
        : `Tachkhis_${b.vehicle.vehicle_id}.pdf`;
      setRecentReports((prev) => [
        {
          id: `rec-${Date.now()}`,
          name: fname,
          format: 'PDF',
          type: labelType,
          period: '2026',
          generatedAt: stamp,
          reportType: b.report_type,
          targetId: b.accident ? b.accident.accident_id : b.vehicle.vehicle_id,
        },
        ...prev,
      ]);
      setPage(1);
    } finally {
      setGenerating(false);
    }
  };

  const handleTemplateClick = async (tplKey: 'accidents' | 'fleet' | 'security' | 'custom') => {
    if (tplKey === 'fleet') {
      window.location.href = getCsvExportUrl('vehicles');
      return;
    }
    const id = tplKey === 'security' ? (vehicles[0]?.vehicle_id || 'VEH-00001') : (accidents[0]?.accident_id || 'ACC-00001');
    const kind = tplKey === 'security' ? 'vehicle' : 'accident';
    const bundle = await apiGet<ReportBundle>(`/reports/${kind}/${id}`);
    await handleGenerate(bundle, tplKey === 'security' ? 'Sécurité' : tplKey === 'custom' ? 'Analyse' : 'Accidents');
  };

  const handleRowDownload = async (item: RecentReportItem) => {
    if (item.format === 'CSV' && item.csvTable) {
      window.location.href = getCsvExportUrl(item.csvTable);
      return;
    }
    if (item.reportType && item.targetId) {
      const b = await apiGet<ReportBundle>(`/reports/${item.reportType}/${item.targetId}`);
      generatePdfReport(b, lang);
    }
  };

  const templates = [
    {
      key: 'accidents' as const,
      title: isFr ? 'Rapport d’accidents' : 'Accident Report',
      desc: isFr ? 'Analyse détaillée des accidents et anomalies' : 'Detailed pre-accident vehicle report',
      icon: BarChart3,
      iconBg: 'bg-[#E5EEFF] dark:bg-blue-500/20 text-[#2E5AD8] dark:text-sky-300',
    },
    {
      key: 'fleet' as const,
      title: isFr ? 'Rapport de flotte' : 'Fleet CSV Export',
      desc: isFr ? 'Export complet des véhicules étudiés' : 'Complete studied vehicles CSV table',
      icon: Car,
      iconBg: 'bg-[#ECE9FE] dark:bg-indigo-500/20 text-[#4F46E5] dark:text-indigo-300',
    },
    {
      key: 'security' as const,
      title: isFr ? 'Rapport de sécurité' : 'Safety & OBD-II',
      desc: isFr ? 'État technique et codes défaut par véhicule' : 'Technical state & OBD-II diagnostics',
      icon: ShieldCheck,
      iconBg: 'bg-[#E0F4E8] dark:bg-emerald-500/20 text-[#1D8C57] dark:text-emerald-300',
    },
    {
      key: 'custom' as const,
      title: isFr ? 'Rapport personnalisé' : 'Custom Report',
      desc: isFr ? 'Choisissez vos critères et exportez' : 'Pick criteria and generate PDF',
      icon: FileText,
      iconBg: 'bg-[#FDECE2] dark:bg-amber-500/20 text-[#DF6A22] dark:text-amber-300',
    },
  ];

  const typeBadgeCls: Record<RecentReportItem['type'], string> = {
    Accidents: 'bg-[#E5EEFF] text-[#2E5AD8] dark:bg-blue-500/20 dark:text-sky-300',
    Flotte: 'bg-[#E0F4E8] text-[#1D8C57] dark:bg-emerald-500/20 dark:text-emerald-300',
    Sécurité: 'bg-[#FEF3DF] text-[#B45309] dark:bg-amber-500/20 dark:text-amber-300',
    Analyse: 'bg-[#ECE9FE] text-[#4F46E5] dark:bg-indigo-500/20 dark:text-indigo-300',
  };

  const totalPages = Math.max(1, Math.ceil(recentReports.length / PAGE_SIZE));
  const pagedReports = useMemo(
    () => recentReports.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [recentReports, page]
  );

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
              {isFr ? 'Rapports' : 'Reports'}
            </h1>
            <p className="text-xs text-[#4a5678] dark:text-slate-400">
              {isFr
                ? 'Générez et consultez des rapports détaillés sur vos données (PDF 10 sections & CSV)'
                : 'Generate and browse detailed 10-section PDF & CSV reports'}
            </p>
          </div>
        </div>
      </div>

      {/* === MAIN 2-COLUMN LAYOUT (8 + 4) === */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* LEFT COLUMN (8 cols): Templates + Recent Reports */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          {/* Modèles de rapports */}
          <div className="rounded-[24px] frost-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[15.5px] font-bold text-[#111834] dark:text-white">
                <LayoutGrid className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
                <span>{isFr ? 'Modèles de rapports' : 'Report Templates'}</span>
              </div>
              <button
                onClick={() => setShowAllSections(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#3b4668] dark:text-cyan-400 hover:underline"
              >
                <span>{isFr ? 'Voir les 10 sections' : 'View 10 sections'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              {templates.map((tpl) => {
                const Icon = tpl.icon;
                return (
                  <div
                    key={tpl.key}
                    className="rounded-2xl bg-white/75 dark:bg-slate-800/70 border border-white/90 dark:border-slate-700/70 p-4 flex flex-col items-center text-center justify-between gap-3 shadow-sm hover:-translate-y-0.5 transition-transform"
                  >
                    <div className={`w-11 h-11 rounded-2xl ${tpl.iconBg} flex items-center justify-center`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <div className="text-[13.5px] font-bold text-[#111834] dark:text-white">{tpl.title}</div>
                      <p className="text-[11px] text-[#5c6887] dark:text-slate-400 leading-snug">{tpl.desc}</p>
                    </div>
                    <button
                      onClick={() => handleTemplateClick(tpl.key)}
                      disabled={generating}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full frost-pill text-xs font-semibold text-[#111834] dark:text-white hover:bg-white dark:hover:bg-slate-700 transition-colors"
                    >
                      <Play className="w-3 h-3" />
                      <span>{isFr ? 'Générer' : 'Generate'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mes rapports récents */}
          <div className="flex-1 rounded-[24px] frost-card overflow-hidden flex flex-col justify-between">
            <div>
              <div className="px-5 py-3.5 border-b border-[#e6ecf6] dark:border-slate-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[15.5px] font-bold text-[#111834] dark:text-white">
                  <Clock className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
                  <span>{isFr ? 'Mes rapports récents' : 'Recent Reports'}</span>
                </div>
                <button
                  onClick={() => setShowAllSections(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#3b4668] dark:text-cyan-400 hover:underline"
                >
                  <span>{isFr ? 'Structure PDF' : 'PDF Structure'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-[12.5px]">
                  <thead className="text-[11px] font-semibold text-[#6a7697] dark:text-slate-400 border-b border-[#eaf0f8] dark:border-slate-800/80">
                    <tr>
                      <th className="py-2.5 pl-5 pr-3">{isFr ? 'Nom du rapport' : 'Report name'}</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">{isFr ? 'Période' : 'Period'}</th>
                      <th className="py-2.5 px-3">{isFr ? 'Généré le' : 'Generated'}</th>
                      <th className="py-2.5 pl-3 pr-5 text-right">{isFr ? 'Actions' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ecf0f8] dark:divide-slate-800/70">
                    {pagedReports.map((item) => (
                      <tr key={item.id} className="hover:bg-white/70 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="py-2.5 pl-5 pr-3 font-medium text-[#111834] dark:text-white whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold text-white shrink-0 ${
                                item.format === 'PDF' ? 'bg-[#E13A55]' : 'bg-[#1D8C57]'
                              }`}
                            >
                              {item.format}
                            </span>
                            <span className="truncate max-w-[230px]">{item.name}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${typeBadgeCls[item.type]}`}>
                            {item.type}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[#4b5675] dark:text-slate-300 whitespace-nowrap">
                          {item.period}
                        </td>
                        <td className="py-2.5 px-3 text-[#4b5675] dark:text-slate-300 tabular-nums whitespace-nowrap">
                          {item.generatedAt}
                        </td>
                        <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => setShowAllSections(true)}
                              className="w-7 h-7 rounded-full hover:bg-[#eef2fa] dark:hover:bg-slate-800 inline-flex items-center justify-center text-[#3b4668] dark:text-slate-300"
                              title="Preview"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleRowDownload(item)}
                              className="w-7 h-7 rounded-full hover:bg-[#eef2fa] dark:hover:bg-slate-800 inline-flex items-center justify-center text-[#3b4668] dark:text-slate-300"
                              title="Download"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleRowDownload(item)}
                              className="w-7 h-7 rounded-full hover:bg-[#eef2fa] dark:hover:bg-slate-800 inline-flex items-center justify-center text-[#6a7697]"
                              aria-label="More"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-[#eaf0f8] dark:border-slate-800/80 flex items-center justify-end">
              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (4 cols): Quick Generation + Report Preview */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Génération rapide */}
          <div className="rounded-[24px] frost-card p-5 space-y-3.5">
            <div className="flex items-center gap-2 text-[15.5px] font-bold text-[#111834] dark:text-white">
              <Zap className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
              <span>{isFr ? 'Génération rapide' : 'Quick Generation'}</span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-[#465273] dark:text-slate-300 font-medium">
                  <Calendar className="w-3.5 h-3.5" />
                  {t.reportsPage.reportType}
                </span>
                <div className="relative">
                  <select
                    value={reportType}
                    onChange={(e) => setReportType(e.target.value as 'accident' | 'vehicle')}
                    className="appearance-none pl-3 pr-7 py-1.5 rounded-xl frost-pill text-xs font-semibold text-[#111834] dark:text-white focus:outline-none cursor-pointer"
                  >
                    <option value="accident">{t.reportsPage.byAccident}</option>
                    <option value="vehicle">{t.reportsPage.byVehicle}</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[#6a7697] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-[#465273] dark:text-slate-300 font-medium">
                  <Car className="w-3.5 h-3.5" />
                  {isFr ? 'Dossier' : 'Target'}
                </span>
                <div className="relative max-w-[195px]">
                  <select
                    value={targetId}
                    onChange={(e) => setTargetId(e.target.value)}
                    className="appearance-none w-full pl-3 pr-7 py-1.5 rounded-xl frost-pill text-xs font-semibold text-[#111834] dark:text-white focus:outline-none cursor-pointer truncate"
                  >
                    {reportType === 'accident'
                      ? accidents.map((a) => (
                          <option key={a.accident_id} value={a.accident_id}>
                            {a.reference} · {a.make} {a.model}
                          </option>
                        ))
                      : vehicles.map((v) => (
                          <option key={v.vehicle_id} value={v.vehicle_id}>
                            {v.vehicle_id} · {v.make} {v.model}
                          </option>
                        ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[#6a7697] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-[#465273] dark:text-slate-300 font-medium">
                  <FileText className="w-3.5 h-3.5" />
                  Format
                </span>
                <div className="relative">
                  <select
                    value={outputFormat}
                    onChange={(e) => setOutputFormat(e.target.value as 'pdf' | 'csv')}
                    className="appearance-none pl-3 pr-7 py-1.5 rounded-xl frost-pill text-xs font-semibold text-[#111834] dark:text-white focus:outline-none cursor-pointer"
                  >
                    <option value="pdf">PDF (10 sections)</option>
                    <option value="csv">CSV</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[#6a7697] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>

            <button
              onClick={() => handleGenerate()}
              disabled={!preview || generating}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full navy-btn text-xs font-bold transition-all disabled:opacity-50"
            >
              <BarChart3 className="w-4 h-4" />
              <span>{t.reportsPage.generatePdf}</span>
            </button>
          </div>

          {/* Aperçu du rapport */}
          <div className="flex-1 rounded-[24px] frost-card p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[15.5px] font-bold text-[#111834] dark:text-white">
                <BarChart3 className="w-4 h-4 text-[#1e2646] dark:text-cyan-400" />
                <span>{isFr ? 'Aperçu du rapport' : 'Report Preview'}</span>
              </div>
              {preview && (
                <span className="text-[11px] font-mono font-bold text-[#2E5AD8] dark:text-cyan-400">
                  {preview.vehicle.vehicle_id}
                </span>
              )}
            </div>

            <div className="flex items-center gap-4">
              {/* Miniature Document Cover Card */}
              <div className="w-28 h-36 rounded-2xl bg-gradient-to-b from-white to-[#e3ebfa] dark:from-slate-800 dark:to-slate-900 border border-white dark:border-slate-700 shadow-sm p-2.5 flex flex-col justify-between shrink-0">
                <div>
                  <div className="text-[9px] font-extrabold text-[#111834] dark:text-white tracking-tight">Tachkhis</div>
                  <div className="text-[7.5px] text-[#526085] dark:text-slate-400 leading-tight mt-0.5">
                    {reportType === 'accident' ? (isFr ? 'Rapport d’Accidents' : 'Accident Report') : (isFr ? 'Rapport Véhicule' : 'Vehicle Report')}
                  </div>
                </div>
                <div className="flex items-end gap-1 h-9 px-1">
                  <span className="flex-1 h-4 rounded-t bg-[#93aee8]" />
                  <span className="flex-1 h-7 rounded-t bg-[#5d7ed6]" />
                  <span className="flex-1 h-5 rounded-t bg-[#93aee8]" />
                  <span className="flex-1 h-8 rounded-t bg-[#3B66D8]" />
                </div>
                <div className="h-5 rounded-lg bg-[#cbd9f4]/70 dark:bg-slate-700 flex items-center justify-center">
                  <Car className="w-4 h-4 text-[#3b4d80] dark:text-cyan-300" />
                </div>
              </div>

              {/* 4 Checkmark Highlights */}
              <div className="space-y-2.5 text-xs text-[#2c3556] dark:text-slate-200">
                {[
                  isFr ? 'Résumé exécutif & véhicule' : 'Executive & vehicle summary',
                  isFr ? 'Graphiques & analyses' : 'Charts & statistics',
                  isFr ? 'Détails des anomalies' : 'Anomaly & OBD-II details',
                  isFr ? 'Sources & limites (non causal)' : 'Sources & limits (non-causal)',
                ].map((txt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#E0F4E8] dark:bg-emerald-500/20 text-[#1D8C57] dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </span>
                    <span className="font-medium leading-tight">{txt}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-[#eef2fa]/90 dark:bg-slate-800/70 px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#2c3556] dark:text-slate-300">
              <Info className="w-4 h-4 text-[#3B66D8] dark:text-cyan-400 shrink-0" />
              <span>{isFr ? 'Disponible en PDF (10 sections) et CSV' : 'Available in PDF (10 sections) and CSV'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Modal: Full 10-Section Preview */}
      {showAllSections && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111834]/40 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-[24px] frost-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#111834] dark:text-white">{t.reportsPage.previewTitle}</h3>
              <button
                onClick={() => setShowAllSections(false)}
                className="w-8 h-8 rounded-full bg-[#eef2fa] dark:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {t.reportsPage.sections.map((sec, i) => (
                <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/75 dark:bg-slate-800/70 text-xs font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>{sec}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setShowAllSections(false)} className="px-4 py-2 rounded-full frost-pill text-xs font-semibold">
                {t.common.close}
              </button>
              <button
                onClick={() => { setShowAllSections(false); handleGenerate(); }}
                className="px-5 py-2 rounded-full navy-btn text-xs font-semibold"
              >
                {t.reportsPage.generatePdf}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
