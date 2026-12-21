import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard, UserCircle2, Users, CalendarCheck2, ClipboardList, BookOpenCheck, FileCheck2,
  Award, IndianRupee, Bell, LogOut, CheckCircle2, Clock, AlertTriangle, ChevronRight, X, Loader2,
  GraduationCap, CalendarDays, TrendingUp, BookOpen, UserCheck, BadgeCheck, Wallet,
} from 'lucide-react';
import {
  portalFetch, portalSession, formatINR, formatDateIN, formatDateTimeIN, statusLabel, reportStatusClass,
  MONTHS, currentIstPeriod,
} from '../../services/portalApi';
import { PortalShell, SectionHeader, StatCard, Notice, LoadingBlock, EmptyState, type ShellNavItem } from './shared';
import { TodayAttendancePanel } from './TodayAttendancePanel';
import { TutorMonthlyReport } from './TutorMonthlyReport';
import { TutorAcademics } from './TutorAcademics';

interface Props {
  onLogout: () => void;
  onPublicHome: () => void;
  showToast: (msg: string) => void;
}

export const TutorPortal: React.FC<Props> = ({ onLogout, onPublicHome, showToast }) => {
  const [profile, setProfile] = useState<any | null>(null);
  const [dashboard, setDashboard] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [fatal, setFatal] = useState<string | null>(null);
  const [tab, setTab] = useState('dashboard');

  const [record, setRecord] = useState<any | null>(null);
  const [recordStudent, setRecordStudent] = useState<any | null>(null);
  const [recordLoading, setRecordLoading] = useState(false);
  const [recordError, setRecordError] = useState<string | null>(null);

  const [calStudent, setCalStudent] = useState('');
  const [calMonth, setCalMonth] = useState(currentIstPeriod().month);
  const [calYear, setCalYear] = useState(currentIstPeriod().year);
  const [calData, setCalData] = useState<any | null>(null);
  const [calLoading, setCalLoading] = useState(false);

  const [salaryMonth, setSalaryMonth] = useState(currentIstPeriod().month);
  const [salaryYear, setSalaryYear] = useState(currentIstPeriod().year);
  const [salary, setSalary] = useState<any | null>(null);
  const [salaryLoading, setSalaryLoading] = useState(false);

  const [notifications, setNotifications] = useState<any[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);

  const years = [currentIstPeriod().year - 1, currentIstPeriod().year, currentIstPeriod().year + 1, currentIstPeriod().year + 2];

  const handleAuthError = (err: any) => {
    if (err?.status === 401 || err?.status === 403) {
      portalSession.clear('TUTOR');
      onLogout();
      return true;
    }
    return false;
  };

  const loadAll = async () => {
    setLoading(true);
    setFatal(null);
    try {
      const [me, dash] = await Promise.all([
        portalFetch<any>('/api/tutor/me', { role: 'TUTOR' }),
        portalFetch<any>('/api/tutor/dashboard', { role: 'TUTOR' }),
      ]);
      setProfile(me);
      setDashboard(dash);
      setCalStudent((cur) => cur || dash?.students?.[0]?.id || '');
    } catch (err: any) {
      if (handleAuthError(err)) return;
      setFatal(err?.message || 'Could not load your tutor portal.');
    } finally {
      setLoading(false);
    }
  };

  const loadDashboardOnly = async () => {
    try {
      const dash = await portalFetch<any>('/api/tutor/dashboard', { role: 'TUTOR' });
      setDashboard(dash);
    } catch (err: any) {
      if (!handleAuthError(err)) showToast(err?.message || 'Could not refresh the dashboard.');
    }
  };

  useEffect(() => { loadAll(); }, []);

  useEffect(() => {
    if (tab === 'attendance' && calStudent) loadCalendar();
  }, [tab, calStudent, calMonth, calYear]);

  useEffect(() => {
    if (tab === 'salary') loadSalary();
  }, [tab, salaryMonth, salaryYear]);

  useEffect(() => {
    if (tab === 'notifications') loadNotifications();
  }, [tab]);

  const goTab = (id: string) => {
    if (id === 'logout') { portalSession.clear('TUTOR'); onLogout(); return; }
    setTab(id);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const loadCalendar = async () => {
    if (!calStudent) return;
    setCalLoading(true);
    try {
      const data = await portalFetch<any>(`/api/tutor/attendance?studentId=${encodeURIComponent(calStudent)}&month=${calMonth}&year=${calYear}`, { role: 'TUTOR' });
      setCalData(data);
    } catch (err: any) {
      if (!handleAuthError(err)) setCalData(null);
    } finally {
      setCalLoading(false);
    }
  };

  const loadSalary = async () => {
    setSalaryLoading(true);
    try {
      const data = await portalFetch<any>(`/api/tutor/salary?month=${salaryMonth}&year=${salaryYear}`, { role: 'TUTOR' });
      setSalary(data);
    } catch (err: any) {
      if (!handleAuthError(err)) setSalary(null);
    } finally {
      setSalaryLoading(false);
    }
  };

  const loadNotifications = async () => {
    setNotifLoading(true);
    try {
      const data = await portalFetch<any[]>('/api/portal/notifications', { role: 'TUTOR' });
      setNotifications(Array.isArray(data) ? data : []);
    } catch (err: any) {
      if (!handleAuthError(err)) setNotifications([]);
    } finally {
      setNotifLoading(false);
    }
  };

  const openRecord = async (student: any) => {
    setRecordStudent(student);
    setRecord(null);
    setRecordError(null);
    setRecordLoading(true);
    const now = currentIstPeriod();
    try {
      const data = await portalFetch<any>(`/api/tutor/students/${encodeURIComponent(student.id)}/record?month=${now.month}&year=${now.year}`, { role: 'TUTOR' });
      setRecord(data);
    } catch (err: any) {
      if (!handleAuthError(err)) setRecordError(err?.message || 'Could not load student record.');
    } finally {
      setRecordLoading(false);
    }
  };

  const unreadCount = (dashboard?.notifications || []).filter((n: any) => !n.read_at).length;
  const navItems: ShellNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'My Profile', icon: UserCircle2 },
    { id: 'students', label: 'My Students', icon: Users, badge: dashboard?.students?.length || 0 },
    { id: 'attendance', label: 'Daily Attendance', icon: CalendarCheck2, badge: dashboard?.stats?.todayClassesPending || 0 },
    { id: 'reports', label: 'Monthly Attendance Report', icon: ClipboardList, badge: dashboard?.stats?.pendingMonthlyReports || 0 },
    { id: 'homework', label: 'Homework', icon: BookOpenCheck },
    { id: 'assignments', label: 'Assignments', icon: FileCheck2 },
    { id: 'tests', label: 'Test & Results', icon: Award },
    { id: 'salary', label: 'Salary & Payments', icon: IndianRupee },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { id: 'logout', label: 'Logout', icon: LogOut },
  ];

  if (loading) {
    return <div className="tw-panel min-h-screen flex items-center justify-center"><LoadingBlock label="Opening Tutor Portal…" /></div>;
  }
  if (fatal || !profile || !dashboard) {
    return (
      <div className="tw-panel min-h-screen flex items-center justify-center p-4">
        <div className="structural-card !transform-none p-6 max-w-md w-full text-center space-y-3">
          <AlertTriangle className="w-9 h-9 text-amber-500 mx-auto" />
          <div className="font-black text-lg text-[#1A1405] dark:text-white">Tutor Portal Unavailable</div>
          <p className="text-xs text-slate-600 dark:text-slate-300">{fatal || 'Your session is invalid. Please log in again.'}</p>
          <button onClick={onLogout} className="w-full py-3 rounded-2xl tw-goldbtn bg-[#F5B800] text-white font-black text-sm cursor-pointer">Go to Tutor Login</button>
        </div>
      </div>
    );
  }

  const stats = dashboard.stats || {};
  const students: any[] = dashboard.students || [];
  const photo = typeof profile.profilePhoto === 'string' && /^(https?:|data:image)/.test(profile.profilePhoto) ? profile.profilePhoto : undefined;

  const renderDashboard = () => (
    <div className="space-y-6">
      <div className="tw-panel-hero structural-card !transform-none p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-16 h-16 rounded-3xl bg-white dark:bg-slate-800 border-2 border-sky-200 dark:border-slate-600 overflow-hidden flex items-center justify-center shrink-0 shadow-sm">
              {photo ? <img src={photo} alt={profile.fullName} className="w-full h-full object-cover" /> : <GraduationCap className="w-8 h-8 text-[#9A6B00]" />}
            </div>
            <div className="min-w-0">
              <div className="tw-serif text-base text-[#FFD24D]">Tutor Portal</div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#1A1405] dark:text-white leading-tight break-words">Welcome, {profile.fullName}</h1>
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg tw-inkpill bg-[#0A0A0A] text-white">{profile.tutorId}</span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-black dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700"><BadgeCheck className="w-3.5 h-3.5" /> Account Verified & Approved</span>
                {profile.aadhaarVerified && <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-100 text-[#0A0A0A] dark:text-[#FFD24D] border border-sky-300 text-[10px] font-black dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-700">Identity Documents Verified</span>}
              </div>
            </div>
          </div>
          <button onClick={() => goTab('attendance')} className="shrink-0 px-5 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer"><CalendarCheck2 className="w-5 h-5" /> Mark Today's Attendance</button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <StatCard label="Assigned Students" value={stats.assignedStudents ?? 0} hint="Active assignments" icon={Users} tone="sky" />
        <StatCard label="Today's Classes" value={`${stats.todayClassesCompleted ?? 0} / ${stats.assignedStudents ?? 0}`} hint={`${stats.todayClassesPending ?? 0} pending today`} icon={CalendarCheck2} tone={stats.todayClassesPending > 0 ? 'amber' : 'emerald'} />
        <StatCard label="Monthly Attendance" value={`${stats.monthlyAttendancePercentage ?? 0}%`} hint={`${stats.monthlyClassesCompleted ?? 0} classes completed`} icon={TrendingUp} tone="emerald" />
        <StatCard label="Pending Monthly Reports" value={stats.pendingMonthlyReports ?? 0} hint="Not submitted or correction needed" icon={ClipboardList} tone={stats.pendingMonthlyReports > 0 ? 'amber' : 'emerald'} />
        <StatCard label="Homework Reviews" value={stats.pendingHomeworkReviews ?? 0} hint="Student submissions waiting" icon={BookOpenCheck} tone="indigo" />
        <StatCard label="Salary This Month" value={formatINR(dashboard.salary?.payment?.status === 'PAID' ? dashboard.salary?.payment?.amount : dashboard.salary?.approvedAmount)} hint={`${dashboard.salary?.approvedClasses ?? 0} approved classes • ${dashboard.salary?.payment?.status === 'PAID' ? 'Paid' : 'Pending'}`} icon={IndianRupee} tone={dashboard.salary?.payment?.status === 'PAID' ? 'emerald' : 'sky'} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-5">
        <div className="structural-card !transform-none p-4 sm:p-5">
          <SectionHeader title="Today's Attendance" subtitle="One tap marks the class completed. Saved to Supabase with server date and time." icon={CalendarCheck2} />
          <TodayAttendancePanel showToast={showToast} onChanged={loadDashboardOnly} />
        </div>
        <div className="space-y-5">
          {stats.pendingMonthlyReports > 0 && (
            <div className="structural-card !transform-none p-4 sm:p-5 border-2 !border-amber-200 dark:!border-amber-800">
              <SectionHeader title="Monthly Reports" subtitle="Action needed" icon={AlertTriangle} />
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{stats.pendingMonthlyReports} assigned student(s) have no submitted report for {MONTHS[currentIstPeriod().month - 1]} {currentIstPeriod().year}, or the admin requested a correction.</p>
              <button onClick={() => goTab('reports')} className="mt-3 w-full py-3 rounded-2xl tw-goldbtn bg-[#F5B800] hover:bg-[#FFD24D] text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"><ClipboardList className="w-4 h-4" /> Open Monthly Attendance Report</button>
            </div>
          )}
          <div className="structural-card !transform-none p-4 sm:p-5">
            <SectionHeader title="Latest Notifications" subtitle="Admin notices, homework, reports, approvals and payments" icon={Bell} actions={<button onClick={() => goTab('notifications')} className="text-xs font-black text-[#9A6B00] hover:underline cursor-pointer">View all</button>} />
            {(dashboard.notifications || []).length === 0 ? <div className="text-xs text-slate-500 dark:text-slate-400 py-3">No notifications yet.</div> : (
              <div className="space-y-2">
                {dashboard.notifications.slice(0, 5).map((n: any) => (
                  <div key={n.id} className={`rounded-xl border p-3 text-xs ${n.read_at ? 'bg-white dark:bg-slate-900 border-sky-100 dark:border-slate-700' : 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800'}`}>
                    <div className="font-black text-[#1A1405] dark:text-white">{n.title}</div>
                    {n.body && <div className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">{n.body}</div>}
                    <div className="text-[10px] text-slate-400 mt-1">{formatDateTimeIN(n.created_at)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const renderProfile = () => (
    <div className="space-y-5">
      <SectionHeader title="My Profile" subtitle="Your details from the admin tutor database. Contact the admin to change registered information." icon={UserCircle2} />
      <div className="structural-card !transform-none p-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pb-5 border-b border-sky-100 dark:border-slate-700">
          <div className="w-20 h-20 rounded-3xl bg-sky-50 dark:bg-slate-800 border-2 border-sky-200 dark:border-slate-600 overflow-hidden flex items-center justify-center shrink-0">
            {photo ? <img src={photo} alt={profile.fullName} className="w-full h-full object-cover" /> : <GraduationCap className="w-9 h-9 text-[#9A6B00]" />}
          </div>
          <div>
            <h3 className="text-xl font-black text-[#1A1405] dark:text-white">{profile.fullName}</h3>
            <div className="flex flex-wrap gap-2 mt-1.5">
              <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg tw-inkpill bg-[#0A0A0A] text-white">{profile.tutorId}</span>
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-black dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700">Account Approved</span>
              <span className="px-2.5 py-1 rounded-full bg-sky-100 text-[#0A0A0A] dark:text-[#FFD24D] border border-sky-300 text-[10px] font-black dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-700">Phone Number Matched (not verified by SMS)</span>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-5 text-xs">
          {[
            ['Registered Email', profile.email || '—'], ['Registered Mobile', profile.phone || '—'],
            ['Highest Qualification', profile.highestQualification || '—'], ['College / Institution', profile.college || '—'],
            ['Teaching Experience', `${profile.teachingExperience || '—'} years`], ['Teaching Area', profile.teachingArea || 'India'],
            ['Teaching Mode', profile.teachingMode || 'Student Home'], ['Availability', profile.availability || '—'],
            ['Identity Documents', profile.aadhaarVerified ? 'Verified by admin' : 'Pending admin verification'],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-sky-50/70 dark:bg-slate-950/60 border border-sky-100 dark:border-slate-700 p-3.5">
              <div className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400">{label}</div>
              <div className="font-bold text-slate-800 dark:text-slate-100 mt-1 break-words">{value}</div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 text-xs">
          <div className="rounded-2xl bg-sky-50/70 dark:bg-slate-950/60 border border-sky-100 dark:border-slate-700 p-3.5"><div className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400">Subjects</div><div className="flex flex-wrap gap-1.5 mt-1.5">{profile.subjects?.length ? profile.subjects.map((s: string) => <span key={s} className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-sky-100 dark:border-slate-700 font-bold">{s}</span>) : '—'}</div></div>
          <div className="rounded-2xl bg-sky-50/70 dark:bg-slate-950/60 border border-sky-100 dark:border-slate-700 p-3.5"><div className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400">Classes Handled</div><div className="flex flex-wrap gap-1.5 mt-1.5">{profile.classes?.length ? profile.classes.map((s: string) => <span key={s} className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-sky-100 dark:border-slate-700 font-bold">{s}</span>) : '—'}</div></div>
        </div>
      </div>
      <Notice tone="info">For security, your Tutor ID cannot be changed from the portal. Contact the admin for any correction to your registered profile or documents.</Notice>
    </div>
  );

  const renderStudents = () => (
    <div className="space-y-5">
      <SectionHeader title="My Students" subtitle="Only students assigned to you by the admin are shown here. Each student has a separate attendance and academic record." icon={Users} />
      {students.length === 0 ? <EmptyState icon={Users} title="No students assigned yet" hint="The admin assigns students from Student Management." /> : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {students.map((s) => {
            const att = s.todayAttendance;
            const attLabel = att?.status === 'PRESENT' ? `Present – ${att.checkInTime || 'saved'}` : att?.status === 'CLASS_NOT_HELD' ? 'Absent' : 'Not marked today';
            return (
              <div key={s.id} className="structural-card !transform-none p-4 sm:p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-black text-lg text-[#1A1405] dark:text-white truncate">{s.studentName}</div>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      <span className="font-mono text-xs font-black px-2 py-0.5 rounded-lg tw-inkpill bg-[#0A0A0A] text-white">{s.reqCode}</span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-sky-50 dark:bg-slate-800 border border-sky-100 dark:border-slate-700">{s.classBoard || 'Class not set'}</span>
                    </div>
                  </div>
                  <div className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${att?.status === 'PRESENT' ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-[#9A6B00]'}`}><UserCheck className="w-4.5 h-4.5" /></div>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <div><strong>Subjects:</strong> {Array.isArray(s.subjects) && s.subjects.length ? s.subjects.join(', ') : '—'}</div>
                  <div><strong>Area:</strong> {s.area || 'India'}{s.scheduledTiming ? ` • ${s.scheduledTiming}` : ''}</div>
                  <div><strong>Fee Rate:</strong> {s.feeRate ? formatINR(s.feeRate) + ' per class' : <span className="text-amber-700 dark:text-amber-300">Not set by admin</span>}</div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-[10px] font-bold">
                  <div className={`rounded-xl border p-2 ${att?.status === 'PRESENT' ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300' : 'bg-slate-50 border-slate-200 text-slate-600 dark:bg-slate-950/50 dark:border-slate-700 dark:text-slate-300'}`}><div className="uppercase opacity-70">Attendance</div><div className="mt-1 text-[11px] font-black">{attLabel}</div></div>
                  <div className="rounded-xl border p-2 bg-indigo-50 border-indigo-200 text-indigo-800 dark:bg-indigo-950/40 dark:border-indigo-800 dark:text-indigo-300"><div className="uppercase opacity-70">Homework</div><div className="mt-1 text-[11px] font-black">{s.pendingHomeworkCount > 0 ? `${s.pendingHomeworkCount} pending` : 'Up to date'}</div></div>
                  <div className={`rounded-xl border p-2 ${reportStatusClass(s.monthlyReportStatus)}`}><div className="uppercase opacity-70">Report</div><div className="mt-1 text-[10px] font-black">{statusLabel(s.monthlyReportStatus)}</div></div>
                </div>
                <button type="button" onClick={() => openRecord(s)} className="mt-auto w-full py-2.5 rounded-2xl tw-inkpill bg-[#0A0A0A] hover:bg-[#1D1508] text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"><BookOpen className="w-4 h-4" /> Open Student Record <ChevronRight className="w-4 h-4" /></button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderAttendance = () => {
    const summary = calData?.summary || { presentDays: 0, notHeldDays: 0, totalClassesCompleted: 0, attendancePercentage: 0 };
    const daysInMonth = new Date(calYear, calMonth, 0).getDate();
    const firstDay = new Date(calYear, calMonth - 1, 1).getDay();
    const byDate = new Map<string, any>((calData?.records || []).map((r: any) => [r.attendance_date, r]));
    const student = students.find((s) => s.id === calStudent);
    return (
      <div className="space-y-5">
        <SectionHeader title="Daily Attendance" subtitle="Mark today's class in one tap. Then review the monthly attendance calendar for each assigned student." icon={CalendarCheck2} />
        <div className="structural-card !transform-none p-4 sm:p-5">
          <h3 className="font-black text-sm text-[#1A1405] dark:text-white mb-3">Today's Attendance – One Tap</h3>
          <TodayAttendancePanel showToast={showToast} onChanged={() => { loadDashboardOnly(); loadCalendar(); }} />
        </div>
        <div className="structural-card !transform-none p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
            <div>
              <h3 className="font-black text-base text-[#1A1405] dark:text-white">Monthly Attendance Calendar</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">Green = class completed (PRESENT). Amber = absent. Saved records cannot be changed by a tutor.</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <select value={calStudent} onChange={(e) => setCalStudent(e.target.value)} className="px-3 py-2.5 rounded-2xl bg-white dark:bg-slate-950 border-2 border-sky-100 dark:border-slate-700 text-xs font-bold">
                {students.length === 0 && <option value="">No students</option>}
                {students.map((s) => <option key={s.id} value={s.id}>{s.reqCode} – {s.studentName}</option>)}
              </select>
              <select value={calMonth} onChange={(e) => setCalMonth(Number(e.target.value))} className="px-3 py-2.5 rounded-2xl bg-white dark:bg-slate-950 border-2 border-sky-100 dark:border-slate-700 text-xs font-bold">
                {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
              <select value={calYear} onChange={(e) => setCalYear(Number(e.target.value))} className="px-3 py-2.5 rounded-2xl bg-white dark:bg-slate-950 border-2 border-sky-100 dark:border-slate-700 text-xs font-bold">
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>
          {student && <div className="text-xs font-bold text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-300">{student.reqCode} • {student.studentName} • {MONTHS[calMonth - 1]} {calYear}</div>}
          {calLoading ? <LoadingBlock label="Loading attendance…" /> : !calStudent ? <EmptyState title="No student selected" /> : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatCard label="Present Days" value={summary.presentDays} tone="emerald" />
                <StatCard label="Absent" value={summary.notHeldDays} tone="amber" />
                <StatCard label="Total Classes Completed" value={summary.totalClassesCompleted} tone="sky" />
                <StatCard label="Attendance %" value={`${summary.attendancePercentage}%`} hint="Completed ÷ marked days" tone="indigo" />
              </div>
              <div className="rounded-2xl border border-sky-100 dark:border-slate-700 bg-white dark:bg-slate-950/60 p-3">
                <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-black text-slate-500 dark:text-slate-400 mb-1.5">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d}>{d}</div>)}
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: firstDay }).map((_, i) => <div key={`blank-${i}`} />)}
                  {Array.from({ length: daysInMonth }).map((_, i) => {
                    const day = i + 1;
                    const date = `${calYear}-${String(calMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    const rec: any = byDate.get(date);
                    const cls = rec?.status === 'PRESENT' ? 'bg-emerald-500 text-white border-emerald-600' : rec?.status === 'CLASS_NOT_HELD' ? 'bg-amber-400 text-slate-950 border-amber-500' : 'bg-sky-50/60 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-sky-100 dark:border-slate-700';
                    return (
                      <div key={date} title={rec ? `${date}: ${statusLabel(rec.status)}${rec.check_in_time ? ` at ${rec.check_in_time}` : ''}${rec.reason ? ` – ${rec.reason}` : ''}` : date} className={`rounded-xl border min-h-[46px] sm:min-h-[58px] p-1.5 flex flex-col items-center justify-center ${cls}`}>
                        <span className="text-xs font-black">{day}</span>
                        {rec && <span className="text-[8px] sm:text-[9px] font-black leading-tight text-center mt-0.5">{rec.status === 'PRESENT' ? (rec.check_in_time || 'Present') : 'Absent'}</span>}
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="flex flex-wrap gap-4 text-[11px] text-slate-600 dark:text-slate-300">
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-500 inline-block" /> Class completed (Present)</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-amber-400 inline-block" /> Absent</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-sky-100 border border-sky-200 inline-block" /> No record</span>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  const renderSalary = () => (
    <div className="space-y-5">
      <SectionHeader title="Salary & Payments" subtitle="Only APPROVED monthly reports are included in payable salary. The admin marks payments as paid." icon={IndianRupee} />
      <div className="structural-card !transform-none p-4 flex flex-col sm:flex-row gap-3 sm:items-end">
        <div><label className="block text-xs font-black mb-1">Month</label><select value={salaryMonth} onChange={(e) => setSalaryMonth(Number(e.target.value))} className="px-3 py-2.5 rounded-2xl bg-white dark:bg-slate-950 border-2 border-sky-100 dark:border-slate-700 text-xs font-bold">{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></div>
        <div><label className="block text-xs font-black mb-1">Year</label><select value={salaryYear} onChange={(e) => setSalaryYear(Number(e.target.value))} className="px-3 py-2.5 rounded-2xl bg-white dark:bg-slate-950 border-2 border-sky-100 dark:border-slate-700 text-xs font-bold">{years.map((y) => <option key={y} value={y}>{y}</option>)}</select></div>
      </div>
      {salaryLoading ? <LoadingBlock /> : salary ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Approved Classes" value={salary.approvedClasses} tone="sky" />
            <StatCard label="Approved Fee Total" value={formatINR(salary.approvedTotal)} tone="emerald" />
            <StatCard label="Payment Status" value={salary.payment?.status === 'PAID' ? 'Paid' : 'Pending'} hint={salary.payment?.paid_at ? formatDateIN(String(salary.payment.paid_at).slice(0, 10)) : 'Awaiting admin payment'} tone={salary.payment?.status === 'PAID' ? 'emerald' : 'amber'} icon={Wallet} />
            <StatCard label="Amount Paid" value={formatINR(salary.payment?.amount || 0)} hint={salary.payment?.notes || ''} tone="indigo" />
          </div>
          <div className="structural-card !transform-none overflow-hidden">
            <div className="px-4 py-3 bg-sky-50 dark:bg-slate-900 border-b border-sky-100 dark:border-slate-700 font-black text-sm text-[#1A1405] dark:text-white">{MONTHS[salary.month - 1]} {salary.year} – Monthly Reports</div>
            {salary.reports.length === 0 ? <div className="p-6 text-xs text-slate-500">No monthly reports for this month yet.</div> : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[620px]">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-[10px] uppercase text-slate-500"><tr><th className="px-4 py-3">Student ID</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Classes</th><th className="px-4 py-3">Fee Rate</th><th className="px-4 py-3">Total Fee</th></tr></thead>
                  <tbody className="divide-y divide-sky-50 dark:divide-slate-800">
                    {salary.reports.map((r: any) => (
                      <tr key={r.id}><td className="px-4 py-3 font-mono font-black text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-300">{r.studentId}</td><td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${reportStatusClass(r.status)}`}>{statusLabel(r.status)}</span></td><td className="px-4 py-3 font-bold">{r.totalClasses}</td><td className="px-4 py-3">{formatINR(r.feeRate)}</td><td className="px-4 py-3 font-black">{formatINR(r.totalFee)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <Notice tone="info">Fee totals use the admin-configured fee rate and completed classes. A report counts only after the admin approves it. Tutors cannot change the agreed fee.</Notice>
        </>
      ) : null}
    </div>
  );

  const renderNotifications = () => (
    <div className="space-y-5">
      <SectionHeader title="Notifications" subtitle="Admin notices (meetings, holidays, how to improve) and updates about homework reviews, monthly reports, account approval and salary." icon={Bell} />
      {notifLoading ? <LoadingBlock /> : notifications.length === 0 ? <EmptyState icon={Bell} title="No notifications yet" /> : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <div key={n.id} className={`structural-card !transform-none p-4 flex items-start justify-between gap-3 ${n.read_at ? '' : 'border-2 !border-sky-300 dark:!border-sky-700'}`}>
              <div className="min-w-0">
                <div className="font-black text-sm text-[#1A1405] dark:text-white flex items-center gap-2">{!n.read_at && <span className="w-2 h-2 rounded-full tw-goldbtn bg-[#F5B800] inline-block" />}{n.title}</div>
                {n.body && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{n.body}</p>}
                <div className="text-[10px] text-slate-400 mt-1.5">{formatDateTimeIN(n.created_at)}</div>
              </div>
              {!n.read_at && <button onClick={async () => { try { await portalFetch(`/api/portal/notifications/${n.id}/read`, { role: 'TUTOR', method: 'PATCH', body: {} }); setNotifications((p) => p.map((x) => x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)); loadDashboardOnly(); } catch { /* ignore */ } }} className="shrink-0 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0A0A0A] dark:text-[#FFD24D] dark:bg-sky-950/60 dark:text-sky-300 border border-sky-200 dark:border-sky-700 text-[11px] font-black cursor-pointer">Mark read</button>}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <PortalShell
      badge="TUTOR PORTAL"
      title={profile.fullName}
      subtitle={profile.tutorId}
      userName={profile.fullName}
      userMeta={`${profile.tutorId} • Approved`}
      avatarUrl={photo}
      navItems={navItems}
      activeTab={tab}
      onTab={goTab}
      onLogout={() => { portalSession.clear('TUTOR'); onLogout(); }}
      onPublicHome={onPublicHome}
      onRefresh={loadAll}
    >
      {tab === 'dashboard' && renderDashboard()}
      {tab === 'profile' && renderProfile()}
      {tab === 'students' && renderStudents()}
      {tab === 'attendance' && renderAttendance()}
      {tab === 'reports' && <TutorMonthlyReport showToast={showToast} students={students} />}
      {tab === 'homework' && <TutorAcademics mode="homework" students={students} showToast={showToast} />}
      {tab === 'assignments' && <TutorAcademics mode="assignments" students={students} showToast={showToast} />}
      {tab === 'tests' && <TutorAcademics mode="tests" students={students} showToast={showToast} />}
      {tab === 'salary' && renderSalary()}
      {tab === 'notifications' && renderNotifications()}

      {/* Student record modal */}
      {recordStudent && (
        <div className="fixed inset-0 z-[60] bg-slate-950/70 p-3 sm:p-6 flex items-center justify-center" onClick={() => setRecordStudent(null)}>
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl border-2 border-sky-200 dark:border-slate-700 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="tw-panel-top sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 text-white">
              <div><div className="font-black text-base sm:text-lg">{recordStudent.studentName}</div><div className="text-[11px] text-sky-100 font-mono">{recordStudent.reqCode} • Current month record</div></div>
              <button onClick={() => setRecordStudent(null)} className="p-2 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 space-y-5">
              {recordLoading ? <LoadingBlock /> : recordError ? <Notice tone="error">{recordError}</Notice> : record ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <StatCard label="Classes Completed" value={record.attendance.summary.totalClassesCompleted} tone="emerald" />
                    <StatCard label="Absent" value={record.attendance.summary.notHeldDays} tone="amber" />
                    <StatCard label="Attendance %" value={`${record.attendance.summary.attendancePercentage}%`} tone="sky" />
                    <StatCard label="Monthly Report" value={<span className="text-sm">{statusLabel(record.report?.status || 'NOT_SUBMITTED')}</span>} tone="indigo" />
                  </div>
                  <div className="rounded-2xl border border-sky-100 dark:border-slate-700 p-4">
                    <div className="text-xs font-black text-[#1A1405] dark:text-white mb-2">Student Information</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-slate-700 dark:text-slate-300">
                      <div><strong>Class / Board:</strong> {record.profile.classBoard || '—'}</div>
                      <div><strong>Subjects:</strong> {(record.profile.subjects || []).join(', ') || '—'}</div>
                      <div><strong>Area:</strong> {record.profile.area || 'India'}</div>
                      <div><strong>Timing:</strong> {record.profile.scheduledTiming || '—'}</div>
                      <div><strong>Guardian:</strong> {record.profile.guardianName || '—'}</div>
                      <div><strong>Guardian Mobile:</strong> {record.profile.guardianMobile || '—'}</div>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-black text-[#1A1405] dark:text-white mb-2">Recent Homework</div>
                    {record.homework.length === 0 ? <div className="text-xs text-slate-500">No homework yet.</div> : <div className="space-y-2">{record.homework.map((h: any) => <div key={h.id} className="rounded-xl border border-sky-100 dark:border-slate-700 p-3 text-xs flex items-center justify-between gap-2"><div><strong>{h.title}</strong> • {h.subject} • Due {formatDateIN(h.due_date)}</div><span className="shrink-0 font-bold text-slate-600 dark:text-slate-300">{h.homework_submissions?.[0]?.status || 'Not submitted'}</span></div>)}</div>}
                  </div>
                  <div>
                    <div className="text-xs font-black text-[#1A1405] dark:text-white mb-2">Recent Tests</div>
                    {record.tests.length === 0 ? <div className="text-xs text-slate-500">No tests yet.</div> : <div className="space-y-2">{record.tests.map((t: any) => { const r = t.test_results?.[0]; return <div key={t.id} className="rounded-xl border border-sky-100 dark:border-slate-700 p-3 text-xs flex items-center justify-between gap-2"><div><strong>{t.title}</strong> • {t.subject} • {formatDateIN(t.test_date)}</div><span className="shrink-0 font-bold">{r ? `${r.marks_obtained}/${t.max_marks}` : '—'} {t.published ? '• Published' : '• Draft'}</span></div>; })}</div>}
                  </div>
                  <button onClick={() => { setRecordStudent(null); goTab('reports'); }} className="w-full py-3 rounded-2xl tw-goldbtn bg-[#F5B800] hover:bg-[#FFD24D] text-white text-xs font-black cursor-pointer">Open Monthly Attendance Report for this Student</button>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  );
};
