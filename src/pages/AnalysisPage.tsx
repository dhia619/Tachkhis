import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  ZAxis,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { Download, FileText, Info, MapPin, ShieldAlert } from 'lucide-react';
import { apiGet, getCsvExportUrl } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Accident } from '../types';
import { PageHeader } from '../components/ui/SharedUI';

interface AnalysisQuestion {
  id: string;
  metric: string;
  data: Record<string, unknown>[];
  interpretation_fr: string;
  interpretation_en: string;
}

interface AnalysisResponse {
  sampleSize: { vehicles: number; accidents: number; faults: number };
  questions: AnalysisQuestion[];
}

const Q5_COLORS = ['#EF4444', '#F59E0B', '#3B82F6', '#22C55E'];

export const AnalysisPage: React.FC = () => {
  const { t, lang, theme } = useApp();
  const isFr = lang === 'fr';
  const navigate = useNavigate();

  const [data, setData] = useState<AnalysisResponse | null>(null);
  const [accidents, setAccidents] = useState<Accident[]>([]);
  const [activeGroup, setActiveGroup] = useState<'wear' | 'severity'>('wear');

  useEffect(() => {
    apiGet<AnalysisResponse>('/analysis').then(setData);
    apiGet<{ items: Accident[] }>('/accidents').then((r) => setAccidents(r.items)).catch(() => {});
  }, []);

  const axisColor = theme === 'dark' ? '#94a3b8' : '#64748b';
  const gridColor = theme === 'dark' ? '#1e293b' : '#e6ecf6';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff',
    borderColor: theme === 'dark' ? '#334155' : '#dbe3f2',
    borderRadius: 14,
    fontSize: 12,
    color: theme === 'dark' ? '#f1f5f9' : '#111834',
  };

  const qById = (id: string) => data?.questions.find((q) => q.id === id);

  const geoSpots = useMemo(() => {
    const coords: Record<string, { cx: number; cy: number }> = {
      Tunis: { cx: 68, cy: 28 },
      Ariana: { cx: 64, cy: 22 },
      'Ben Arous': { cx: 71, cy: 33 },
      Bizerte: { cx: 56, cy: 14 },
      Nabeul: { cx: 82, cy: 34 },
      Sousse: { cx: 74, cy: 62 },
      Monastir: { cx: 79, cy: 69 },
      Sfax: { cx: 72, cy: 96 },
      Gabès: { cx: 62, cy: 125 },
      Kairouan: { cx: 58, cy: 70 },
    };
    const counts = new Map<string, number>();
    for (const a of accidents) {
      const city = a.location.split('—')[0].trim();
      counts.set(city, (counts.get(city) || 0) + 1);
    }
    return Object.entries(coords).map(([city, pos]) => {
      const c = counts.get(city) || 1;
      const tier = c >= 3 ? 'high' : c === 2 ? 'med' : 'low';
      return { city, count: c, tier, ...pos };
    });
  }, [accidents]);

  const renderInterpretation = (q?: AnalysisQuestion) => {
    if (!q) return null;
    return (
      <div className="mt-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2 text-xs text-[#2c3556] dark:text-slate-200 leading-relaxed">
        <Info className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
        <span>{isFr ? q.interpretation_fr : q.interpretation_en}</span>
      </div>
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-2 pb-4 space-y-3">
      <PageHeader
        backTo="/"
        title={isFr ? 'Analyse statistique' : 'Statistical Analysis'}
        subtitle={t.analysisPage.subtitle}
        right={
          <>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-800 dark:text-amber-300 text-xs font-bold">
              <ShieldAlert className="w-3.5 h-3.5" />
              {t.analysisPage.nonCausalBadge}
            </span>
            <a
              href={getCsvExportUrl('accidents')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full frost-pill text-xs font-semibold text-[#1b2342] dark:text-slate-200 hover:bg-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </a>
            <button
              onClick={() => navigate('/reports')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full navy-btn text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isFr ? 'Rapports PDF' : 'PDF Reports'}</span>
            </button>
          </>
        }
      />

      {!data ? (
        <div className="py-12 text-center text-sm text-[#526085]">{t.common.loading}</div>
      ) : (
        <>
          {/* Sample Context Strip + 2-Group Tab Switcher */}
          <div className="rounded-2xl frost-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="inline-flex items-center p-0.5 rounded-full bg-[#e8eef8] gap-0.5">
              <button
                onClick={() => setActiveGroup('wear')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  activeGroup === 'wear' ? 'navy-btn' : 'text-[#434c6b] hover:text-[#111834]'
                }`}
              >
                Questions 1–3 · Âge, Kilométrage & Systèmes
              </button>
              <button
                onClick={() => setActiveGroup('severity')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  activeGroup === 'severity' ? 'navy-btn' : 'text-[#434c6b] hover:text-[#111834]'
                }`}
              >
                Questions 4–6 · Gravité, Freins/Pneus & Cumul
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[#526085] font-medium">
              <span><strong className="text-[#111834]">{data.sampleSize.vehicles}</strong> véhicules</span>
              <span>·</span>
              <span><strong className="text-[#111834]">{data.sampleSize.accidents}</strong> accidents</span>
              <span>·</span>
              <span><strong className="text-[#111834]">{data.sampleSize.faults}</strong> codes OBD-II</span>
            </div>
          </div>

          {/* 3-Chart Grid for Active Tab */}
          {activeGroup === 'wear' ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Q1: Age vs anomalies */}
            <div className="rounded-[24px] frost-card p-5 flex flex-col">
              <div className="flex items-start justify-between gap-2 mb-3">
                <h2 className="text-sm font-bold text-[#111834] dark:text-white">{t.analysisPage.questions.q1}</h2>
                <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#E5EEFF] text-[#2E5AD8] whitespace-nowrap">
                  {qById('q1')?.metric}
                </span>
              </div>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={qById('q1')?.data || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="avgAnomalies" name={isFr ? 'Moy. anomalies' : 'Avg anomalies'} fill="#3B66D8" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="avgPoor" name={isFr ? 'Moy. critiques (rouge)' : 'Avg poor (red)'} fill="#EF4444" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {renderInterpretation(qById('q1'))}
            </div>

            {/* Q2: Mileage vs equipment wear */}
            <div className="rounded-[24px] frost-card p-5 flex flex-col">
              <div className="flex items-start justify-between gap-2 mb-3">
                <h2 className="text-sm font-bold text-[#111834] dark:text-white">{t.analysisPage.questions.q2}</h2>
                <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#ECE9FE] text-[#4F46E5] whitespace-nowrap">
                  {qById('q2')?.metric}
                </span>
              </div>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 10, right: 15, bottom: 5, left: -10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis type="number" dataKey="mileageK" name="km" unit="k" tick={{ fill: axisColor, fontSize: 11 }} />
                    <YAxis type="number" dataKey="anomalies" name={isFr ? 'Anomalies' : 'Anomalies'} tick={{ fill: axisColor, fontSize: 11 }} />
                    <ZAxis type="number" dataKey="poor" range={[40, 200]} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ strokeDasharray: '3 3' }} />
                    <Scatter name={isFr ? 'Véhicules' : 'Vehicles'} data={qById('q2')?.data || []} fill="#3B82F6" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
              {renderInterpretation(qById('q2'))}
            </div>

            {/* Q3: Fault codes by system */}
            <div className="rounded-[24px] frost-card p-5 flex flex-col">
              <div className="flex items-start justify-between gap-2 mb-3">
                <h2 className="text-sm font-bold text-[#111834] dark:text-white">{t.analysisPage.questions.q3}</h2>
                <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#E5EEFF] text-[#2E5AD8] whitespace-nowrap">
                  {qById('q3')?.metric}
                </span>
              </div>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={(qById('q3')?.data || []).map((d) => ({ ...d, label: t.systems[String(d.name)] || d.name }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: axisColor, fontSize: 11 }} allowDecimals={false} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="total" name={isFr ? 'Total codes' : 'Total codes'} fill="#6366F1" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="critical" name={isFr ? 'Critiques / Élevés' : 'Critical / High'} fill="#EF4444" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {renderInterpretation(qById('q3'))}
            </div>
          </div>
          ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Q4: Severity vs anomalies */}
            <div className="rounded-[24px] frost-card p-5 flex flex-col">
              <div className="flex items-start justify-between gap-2 mb-3">
                <h2 className="text-sm font-bold text-[#111834] dark:text-white">{t.analysisPage.questions.q4}</h2>
                <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#FEF3DF] text-[#B45309] whitespace-nowrap">
                  {qById('q4')?.metric}
                </span>
              </div>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={qById('q4')?.data || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="avgAnomalies" name={isFr ? 'Moy. anomalies' : 'Avg anomalies'} fill="#0EA5E9" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="avgPoor" name={isFr ? 'Moy. critiques' : 'Avg poor'} fill="#EF4444" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {renderInterpretation(qById('q4'))}
            </div>

            {/* Q5: Brake/tire problems in accidents */}
            <div className="rounded-[24px] frost-card p-5 flex flex-col">
              <div className="flex items-start justify-between gap-2 mb-3">
                <h2 className="text-sm font-bold text-[#111834] dark:text-white">{t.analysisPage.questions.q5}</h2>
                <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#FCE6EB] text-[#DC354E] whitespace-nowrap">
                  {qById('q5')?.metric}
                </span>
              </div>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={qById('q5')?.data || []} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3} stroke="none">
                      {(qById('q5')?.data || []).map((_, idx) => <Cell key={idx} fill={Q5_COLORS[idx % Q5_COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              {renderInterpretation(qById('q5'))}
            </div>

            {/* Q6: Anomaly accumulation + Geographic distribution */}
            <div className="rounded-[24px] frost-card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <h2 className="text-sm font-bold text-[#111834] dark:text-white">{t.analysisPage.questions.q6}</h2>
                  <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#FCE6EB] text-[#DC354E] whitespace-nowrap">
                    {qById('q6')?.metric}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <div className="sm:col-span-7 h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={qById('q6')?.data || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                        <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: axisColor, fontSize: 11 }} allowDecimals={false} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Bar dataKey="value" name={isFr ? 'Véhicules' : 'Vehicles'} fill="#3B82F6" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="sm:col-span-5 flex flex-col items-center justify-center rounded-2xl bg-white/55 dark:bg-slate-800/40 p-2.5">
                    <div className="text-[11px] font-bold text-[#111834] dark:text-white flex items-center gap-1 mb-1">
                      <MapPin className="w-3 h-3 text-[#6D4AFF]" />
                      {isFr ? 'Répartition géo.' : 'Geo spread'}
                    </div>
                    <svg viewBox="0 0 120 155" className="w-24 h-32" fill="none">
                      <path
                        d="M52 8 C66 6, 76 12, 82 22 C88 28, 92 34, 84 42 C78 48, 86 58, 82 72 C78 86, 86 96, 76 112 C68 124, 72 138, 60 148 C48 144, 42 130, 44 114 C46 98, 34 86, 38 68 C42 52, 34 38, 42 22 C46 14, 48 10, 52 8 Z"
                        fill="#c7d5f0"
                        fillOpacity="0.65"
                        stroke="#9db1dc"
                        strokeWidth="1.2"
                      />
                      {geoSpots.map((sp) => {
                        const fill = sp.tier === 'high' ? '#6D4AFF' : sp.tier === 'med' ? '#60A5FA' : '#A5B4FC';
                        const r = sp.tier === 'high' ? 5.5 : sp.tier === 'med' ? 4 : 3;
                        return (
                          <g key={sp.city}>
                            <circle cx={sp.cx} cy={sp.cy} r={r * 2} fill={fill} fillOpacity="0.22" />
                            <circle cx={sp.cx} cy={sp.cy} r={r} fill={fill}><title>{`${sp.city}: ${sp.count}`}</title></circle>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>
              </div>
              {renderInterpretation(qById('q6'))}
            </div>
          </div>
          )}
        </>
      )}
    </div>
  );
};
