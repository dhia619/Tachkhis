import React from 'react';
import { CheckCircle2, AlertTriangle, XOctagon, HelpCircle, ShieldAlert, ShieldCheck, Info } from 'lucide-react';
import { FaultSeverity, Reliability, Severity, Status } from '../types';
import { useApp } from '../context/AppContext';

export const StatusBadge: React.FC<{
  status: Status;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ status, size = 'sm', className = '' }) => {
  const { t } = useApp();

  const cfg: Record<Status, { icon: React.ReactNode; style: string }> = {
    Good: {
      icon: <CheckCircle2 className={size === 'lg' ? 'w-4 h-4' : 'w-3.5 h-3.5'} />,
      style: 'bg-[#E3F5EA] dark:bg-[#22C55E]/15 text-[#15803D] dark:text-[#4ADE80] border-[#BBF7D0] dark:border-[#22C55E]/35',
    },
    Moderate: {
      icon: <AlertTriangle className={size === 'lg' ? 'w-4 h-4' : 'w-3.5 h-3.5'} />,
      style: 'bg-[#FEF3DF] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FBBF24] border-[#FDE68A] dark:border-[#F59E0B]/35',
    },
    Poor: {
      icon: <XOctagon className={size === 'lg' ? 'w-4 h-4' : 'w-3.5 h-3.5'} />,
      style: 'bg-[#FCE8EC] dark:bg-[#EF4444]/15 text-[#DC2626] dark:text-[#F87171] border-[#F9C6D0] dark:border-[#EF4444]/40',
    },
    'No data': {
      icon: <HelpCircle className={size === 'lg' ? 'w-4 h-4' : 'w-3.5 h-3.5'} />,
      style: 'bg-[#EDF1F8] dark:bg-[#94A3B8]/15 text-[#52607D] dark:text-slate-300 border-[#D8E0EF] dark:border-[#94A3B8]/35',
    },
  };

  const sz =
    size === 'lg'
      ? 'px-3 py-1.5 text-sm font-semibold gap-1.5'
      : size === 'md'
        ? 'px-2.5 py-1 text-xs font-semibold gap-1.5'
        : 'px-2.5 py-0.5 text-[11px] font-semibold gap-1';

  return (
    <span className={`inline-flex items-center rounded-full border whitespace-nowrap ${cfg[status].style} ${sz} ${className}`}>
      {cfg[status].icon}
      <span>{t.status[status]}</span>
    </span>
  );
};

export const SeverityBadge: React.FC<{ severity: Severity }> = ({ severity }) => {
  const { t } = useApp();
  const map: Record<Severity, { icon: React.ReactNode; cls: string }> = {
    Minor: {
      icon: <Info className="w-3.5 h-3.5" />,
      cls: 'bg-[#E6EEFF] dark:bg-sky-500/15 text-[#2563EB] dark:text-sky-300 border-[#C7D9FF] dark:border-sky-500/30',
    },
    Moderate: {
      icon: <AlertTriangle className="w-3.5 h-3.5" />,
      cls: 'bg-[#FEF3DF] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FBBF24] border-[#FDE68A] dark:border-[#F59E0B]/35',
    },
    Severe: {
      icon: <ShieldAlert className="w-3.5 h-3.5" />,
      cls: 'bg-[#FDECE3] dark:bg-orange-500/20 text-[#C2410C] dark:text-orange-300 border-[#FCD4BE] dark:border-orange-500/40',
    },
    Fatal: {
      icon: <XOctagon className="w-3.5 h-3.5" />,
      cls: 'bg-[#FCE8EC] dark:bg-[#EF4444]/15 text-[#DC2626] dark:text-[#F87171] border-[#F9C6D0] dark:border-[#EF4444]/40',
    },
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${map[severity].cls}`}>
      {map[severity].icon}
      {t.severity[severity]}
    </span>
  );
};

export const FaultSeverityBadge: React.FC<{ severity: FaultSeverity }> = ({ severity }) => {
  const { t } = useApp();
  const map: Record<FaultSeverity, { icon: React.ReactNode; cls: string }> = {
    Low: {
      icon: <ShieldCheck className="w-3.5 h-3.5" />,
      cls: 'bg-[#E3F5EA] dark:bg-[#22C55E]/15 text-[#15803D] dark:text-[#4ADE80] border-[#BBF7D0] dark:border-[#22C55E]/35',
    },
    Medium: {
      icon: <AlertTriangle className="w-3.5 h-3.5" />,
      cls: 'bg-[#FEF3DF] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FBBF24] border-[#FDE68A] dark:border-[#F59E0B]/35',
    },
    High: {
      icon: <ShieldAlert className="w-3.5 h-3.5" />,
      cls: 'bg-[#FDECE3] dark:bg-orange-500/20 text-[#C2410C] dark:text-orange-300 border-[#FCD4BE] dark:border-orange-500/40',
    },
    Critical: {
      icon: <XOctagon className="w-3.5 h-3.5" />,
      cls: 'bg-[#FCE8EC] dark:bg-[#EF4444]/15 text-[#DC2626] dark:text-[#F87171] border-[#F9C6D0] dark:border-[#EF4444]/40',
    },
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${map[severity].cls}`}>
      {map[severity].icon}
      {t.faultSeverity[severity]}
    </span>
  );
};

export const ReliabilityBadge: React.FC<{ reliability: Reliability }> = ({ reliability }) => {
  const { t } = useApp();
  const map: Record<Reliability, string> = {
    measured: 'bg-[#E6EEFF] dark:bg-cyan-500/15 text-[#2563EB] dark:text-cyan-300 border-[#C7D9FF] dark:border-cyan-500/30',
    declared: 'bg-[#ECE9FE] dark:bg-indigo-500/15 text-[#4F46E5] dark:text-indigo-300 border-[#DDD6FE] dark:border-indigo-500/30',
    estimated: 'bg-[#EDF1F8] dark:bg-slate-500/15 text-[#52607D] dark:text-slate-300 border-[#D8E0EF] dark:border-slate-400/30',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-medium whitespace-nowrap ${map[reliability]}`}>
      {t.reliability[reliability]}
    </span>
  );
};
