import React, { useEffect, useState } from 'react';
import {
  Users, GraduationCap, UserCheck, UserCog, ShieldCheck, CalendarCheck2, TrendingUp, ClipboardList,
  Clock, AlertTriangle, BookOpenCheck, Award, RefreshCw,
} from 'lucide-react';
import { portalFetch } from '../../services/portalApi';

interface Props {
  onNavigateTab: (tab: string) => void;
}

export const PortalOverviewStats: React.FC<Props> = ({ onNavigateTab }) => {
  const [stats, setStats] = useState<any | null>(null);
  const [error, setError] = useState(false);

  const load = async () => {
    setError(false);
    try { setStats(await portalFetch<any>('/api/admin/portal/overview', { role: 'ADMIN' })); }
    catch { setError(true); }
  };
  useEffect(() => { load(); }, []);

  if (error) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 p-4 text-xs text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span><strong>Portal statistics are not available yet.</strong> Run <code className="font-mono font-bold">supabase_portal_migration.sql</code> in Supabase, then refresh.</span>
        <button onClick={load} className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-black self-start cursor-pointer">Retry</button>
      </div>
    );
  }
  if (!stats) {
    return (
      <div className="rounded-3xl border border-sky-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/50 p-5 animate-pulse">
        <div className="h-4 w-56 bg-sky-100 dark:bg-slate-800 rounded mb-3" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">{Array.from({ length: 12 }).map((_, i) => <div key={i} className="h-24 rounded-2xl bg-sky-50 dark:bg-slate-800/70" />)}</div>
      </div>
    );
  }

  const cards = [
    { label: 'Total Tutors', value: stats.totalTutors, icon: Users, tab: 'tutors', tone: 'bg-sky-50 border-sky-200 text-sky-900 dark:bg-sky-950/50 dark:border-sky-700 dark:text-sky-200' },
    { label: 'Total Students', value: stats.totalStudents, icon: GraduationCap, tab: 'students', tone: 'bg-indigo-50 border-indigo-200 text-indigo-900 dark:bg-indigo-950/50 dark:border-indigo-700 dark:text-indigo-200' },
    { label: 'Active Tutors', value: stats.activeTutors, icon: UserCheck, tab: 'accounts', tone: 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-700 dark:text-emerald-200' },
    { label: 'Active Students', value: stats.activeStudents, icon: GraduationCap, tab: 'accounts', tone: 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-700 dark:text-emerald-200' },
    { label: 'Pending Accounts', value: stats.pendingAccounts, icon: UserCog, tab: 'accounts', tone: stats.pendingAccounts > 0 ? 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/50 dark:border-amber-700 dark:text-amber-200' : 'bg-white border-slate-200 text-slate-700 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200' },
    { label: "Today's Attendance", value: stats.todaysAttendance, icon: CalendarCheck2, tab: 'attendance', tone: 'bg-sky-50 border-sky-200 text-sky-900 dark:bg-sky-950/50 dark:border-sky-700 dark:text-sky-200' },
    { label: 'Monthly Classes Completed', value: stats.monthlyClassesCompleted, icon: TrendingUp, tab: 'attendance', tone: 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-700 dark:text-emerald-200' },
    { label: 'Reports Submitted', value: stats.reportsSubmitted, icon: ClipboardList, tab: 'reports', tone: 'bg-sky-50 border-sky-200 text-sky-900 dark:bg-sky-950/50 dark:border-sky-700 dark:text-sky-200' },
    { label: 'Reports Pending', value: stats.reportsPending, icon: Clock, tab: 'reports', tone: stats.reportsPending > 0 ? 'bg-indigo-50 border-indigo-200 text-indigo-900 dark:bg-indigo-950/50 dark:border-indigo-700 dark:text-indigo-200' : 'bg-white border-slate-200 text-slate-700 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200' },
    { label: 'Correction Required', value: stats.reportsRequiringCorrection, icon: AlertTriangle, tab: 'reports', tone: stats.reportsRequiringCorrection > 0 ? 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/50 dark:border-amber-700 dark:text-amber-200' : 'bg-white border-slate-200 text-slate-700 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200' },
    { label: 'Pending Homework', value: stats.pendingHomework, icon: BookOpenCheck, tab: 'homework', tone: 'bg-indigo-50 border-indigo-200 text-indigo-900 dark:bg-indigo-950/50 dark:border-indigo-700 dark:text-indigo-200' },
    { label: 'Upcoming Tests', value: stats.upcomingTests, icon: Award, tab: 'tests', tone: 'bg-sky-50 border-sky-200 text-sky-900 dark:bg-sky-950/50 dark:border-sky-700 dark:text-sky-200' },
  ];

  return (
    <div className="rounded-3xl border border-sky-200 dark:border-slate-700 bg-white/80 dark:bg-[#0A0A0A]/80 p-5 shadow-md shadow-sky-900/10 ">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="text-sm font-black text-[#1A1405] dark:text-white uppercase tracking-wider flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-[#9A6B00]" /> Tutor &amp; Student Portal Overview</h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Live counts from portal accounts, attendance, monthly reports, homework and tests. Click a card to open that section.</p>
        </div>
        <button onClick={load} className="p-2 rounded-xl bg-sky-50 hover:bg-sky-100 dark:bg-slate-800 text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-200 border border-sky-200 dark:border-slate-700 cursor-pointer" title="Refresh portal statistics"><RefreshCw className="w-3.5 h-3.5" /></button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2.5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button key={c.label} type="button" onClick={() => onNavigateTab(c.tab)} className={`text-left rounded-2xl border-2 p-3 transition-all hover:-translate-y-0.5 cursor-pointer ${c.tone}`}>
              <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-black uppercase tracking-tight opacity-85 leading-tight">{c.label}</span><Icon className="w-4 h-4 shrink-0 opacity-70" /></div>
              <div className="text-2xl font-black mt-1.5">{c.value}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
