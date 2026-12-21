import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard, UserCircle2, CalendarCheck2, BookOpenCheck, FileCheck2, Award, ClipboardList,
  Bell, LogOut, CheckCircle2, Clock, AlertCircle, Loader2, Upload, Send, TrendingUp, GraduationCap,
  Download, CalendarDays, FileText, X, BadgeCheck, Users,
} from 'lucide-react';
import {
  portalFetch, portalSession, uploadPortalFile, downloadReportPdf, formatDateIN, formatDateTimeIN,
  formatINR, statusLabel, reportStatusClass, MONTHS, currentIstPeriod,
} from '../../services/portalApi';
import {
  PortalShell, SectionHeader, StatCard, Notice, LoadingBlock, EmptyState, ProtectedImage, DownloadFileButton,
  type ShellNavItem,
} from './shared';

interface StudentProps {
  onLogout: () => void;
  onPublicHome: () => void;
  showToast: (msg: string) => void;
}

const inp = 'w-full px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-950 border-2 border-sky-100 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#F5B800]';

function WorkItem({ item, kind, showToast, onDone }: { item: any; kind: 'homework' | 'assignments'; showToast: (m: string) => void; onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sub = item.submission;
  const completed = sub?.status === 'COMPLETED';
  const correction = sub?.status === 'CORRECTION_REQUIRED';
  const text = kind === 'homework' ? item.description : item.instructions;
  const purpose = kind === 'homework' ? 'homework_submission' : 'assignment_submission';
  const base = kind === 'homework' ? 'homework' : 'assignments';

  const submit = async () => {
    setError(null);
    if (!file) { setError('Choose a PDF or image of your answer first.'); return; }
    setBusy(true);
    try {
      const uploaded = await uploadPortalFile('STUDENT', purpose, file);
      await portalFetch(`/api/student/${base}/${item.id}/submissions`, {
        role: 'STUDENT', method: 'POST', body: { fileId: uploaded.id, note: note.trim() },
      });
      showToast(kind === 'homework' ? 'Homework submitted to your tutor.' : 'Assignment submitted to your tutor.');
      setFile(null); setNote('');
      onDone();
    } catch (err: any) {
      setError(err?.message || 'Could not submit your work.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="structural-card !transform-none p-4 sm:p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-black text-base text-[#1A1405] dark:text-white">{item.title}</div>
          <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{item.subject} • Assigned {formatDateIN(String(item.created_at || '').slice(0, 10))}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-full text-[10px] font-black border bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-700 flex items-center gap-1"><Clock className="w-3 h-3" /> Due {formatDateIN(item.due_date)}</span>
          <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${completed ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700' : correction ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700' : sub ? 'bg-indigo-100 text-indigo-800 border-indigo-300 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-700' : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600'}`}>{sub ? (completed ? 'Completed' : correction ? 'Correction Requested' : 'Submitted – Under Review') : 'Not Submitted'}</span>
        </div>
      </div>
      {text && <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{text}</p>}
      {item.attachment && <div><DownloadFileButton role="STUDENT" fileId={item.attachment.fileId} fileName={item.attachment.originalName} label={`Attachment: ${item.attachment.originalName}`} /></div>}

      {sub && (
        <div className="rounded-2xl bg-sky-50/70 dark:bg-slate-950/50 border border-sky-100 dark:border-slate-700 p-3.5 space-y-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-black text-[#1A1405] dark:text-white">Your submission</span>
            <span className="text-slate-500 dark:text-slate-400">Sent {formatDateTimeIN(sub.submitted_at)}</span>
            {sub.file && <DownloadFileButton role="STUDENT" fileId={sub.file.fileId} fileName={sub.file.originalName} label={`Open my file: ${sub.file.originalName}`} />}
          </div>
          {sub.note && <div className="text-slate-700 dark:text-slate-300"><strong>Your note:</strong> {sub.note}</div>}
          {sub.tutor_feedback && (
            <div className={`rounded-xl p-3 border ${correction ? 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-200' : 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'}`}>
              <strong>Tutor feedback:</strong> {sub.tutor_feedback}
            </div>
          )}
        </div>
      )}

      {!completed && (
        <div className="rounded-2xl border-2 border-dashed border-sky-200 dark:border-slate-700 p-3.5 space-y-2.5">
          <div className="text-xs font-black text-[#1A1405] dark:text-white">{correction ? 'Submit Corrected Work' : sub ? 'Replace Submission (before review)' : 'Submit Your Work'}</div>
          {error && <Notice tone="error">{error}</Notice>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold mb-1 text-slate-600 dark:text-slate-300">Answer file (PDF, JPG, PNG or WEBP)</label>
              <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] || null)} className="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:px-3 file:py-2 file:rounded-xl file:border-0 file:tw-inkpill bg-[#0A0A0A] file:text-white file:font-bold file:text-xs file:cursor-pointer" />
              {file && <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-bold mt-1 truncate">Selected: {file.name}</div>}
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1 text-slate-600 dark:text-slate-300">Note for your tutor (optional)</label>
              <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder="Example: Answers are on page 2." className={inp} />
            </div>
          </div>
          <button type="button" onClick={submit} disabled={busy || !file} className="px-5 py-3 rounded-2xl tw-goldbtn bg-[#F5B800] hover:bg-[#FFD24D] text-white text-xs font-black flex items-center gap-2 disabled:opacity-50 cursor-pointer">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} {busy ? 'Uploading and submitting…' : 'Upload & Submit'}
          </button>
        </div>
      )}
    </div>
  );
}

function ReportDetailModal({ role, reportId, onClose }: { role: 'STUDENT'; reportId: string; onClose: () => void }) {
  const [detail, setDetail] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  useEffect(() => {
    setLoading(true);
    portalFetch<any>(`/api/student/monthly-reports/${reportId}`, { role: 'STUDENT' })
      .then(setDetail).catch((e) => setError(e?.message || 'Could not load this report.')).finally(() => setLoading(false));
  }, [reportId]);
  const downloadPdf = async () => {
    if (!detail) return;
    setPdfBusy(true);
    try { await downloadReportPdf('STUDENT', detail.id, `Monthly-Progress-Report-${detail.monthName}-${detail.year}.pdf`); }
    catch (e: any) { setError(e?.message || 'Could not download the PDF.'); }
    setPdfBusy(false);
  };
  return (
    <div className="fixed inset-0 z-[65] bg-slate-950/75 p-3 sm:p-6 flex items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl border-2 border-sky-200 dark:border-slate-700 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="tw-panel-top sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 text-white">
          <div><div className="font-black text-base sm:text-lg">Monthly Progress Report</div><div className="text-[11px] text-sky-100">{detail ? `${detail.monthName} ${detail.year} • ${detail.studentName} (${detail.studentId})` : 'Loading…'}</div></div>
          <div className="flex items-center gap-2">
            {detail && <button onClick={downloadPdf} disabled={pdfBusy} className="px-3 py-2 rounded-xl bg-white text-[#1A1405] text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60">{pdfBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />} PDF</button>}
            <button onClick={onClose} className="p-2 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"><X className="w-5 h-5" /></button>
          </div>
        </div>
        <div className="p-5 space-y-5">
          {error && <Notice tone="error">{error}</Notice>}
          {loading ? <LoadingBlock /> : detail ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatCard label="Classes Completed" value={detail.totalClasses} tone="emerald" />
                <StatCard label="Tests Conducted" value={detail.page2?.totalTests || 0} tone="sky" />
                <StatCard label="Overall Percentage" value={detail.page2?.totalMaxMarks > 0 ? `${detail.page2.overallPercentage}%` : '—'} tone="indigo" />
                <StatCard label="Overall Grade" value={<span className="text-base">{detail.page2?.overallGrade || '—'}</span>} tone="amber" />
              </div>
              <div className="rounded-2xl border border-sky-100 dark:border-slate-700 p-4 text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
                <div className="font-black text-sm text-[#1A1405] dark:text-white mb-1">Attendance Summary</div>
                <div><strong>Student:</strong> {detail.studentName} ({detail.studentId}) • {detail.classBoard}</div>
                <div><strong>Tutor:</strong> {detail.tutorName} ({detail.tutorId})</div>
                <div><strong>Total classes completed:</strong> {detail.totalClasses} • <strong>Absences / rescheduled:</strong> {detail.absencesRescheduled}</div>
                <div><strong>Approved by admin:</strong> {formatDateTimeIN(detail.reviewedAt)}</div>
              </div>
              <div className="rounded-2xl border border-sky-100 dark:border-slate-700 overflow-hidden">
                <div className="px-4 py-2.5 bg-sky-50 dark:bg-slate-800 font-black text-xs text-[#1A1405] dark:text-white">Test Performance</div>
                {detail.assessments.length === 0 ? <div className="p-4 text-xs text-slate-500">No tests recorded in this month.</div> : (
                  <div className="overflow-x-auto"><table className="w-full text-left text-xs min-w-[560px]"><thead className="text-[10px] uppercase text-slate-500 bg-slate-50 dark:bg-slate-950"><tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Subject</th><th className="px-3 py-2">Chapter / Topic</th><th className="px-3 py-2">Marks</th><th className="px-3 py-2">Grade / Remarks</th></tr></thead><tbody className="divide-y divide-sky-50 dark:divide-slate-800">{detail.assessments.map((a: any) => <tr key={a.sNo}><td className="px-3 py-2 whitespace-nowrap">{formatDateIN(a.date)}</td><td className="px-3 py-2 font-bold">{a.subject}</td><td className="px-3 py-2">{a.chapter || '—'}</td><td className="px-3 py-2 font-black">{a.marksScored}/{a.maxMarks}</td><td className="px-3 py-2">{a.gradeRemarks || '—'}</td></tr>)}</tbody></table></div>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {([
                  ['Syllabus Coverage & Conceptual Clarity', detail.page2?.clarifications?.syllabusCoverage],
                  ['Homework, Practice & Class Focus', detail.page2?.clarifications?.homeworkPractice],
                  ['Key Strengths & Weak Areas', detail.page2?.clarifications?.strengthsWeaknesses],
                  ['Action Plan & Parent Feedback', detail.page2?.clarifications?.actionPlan],
                ] as const).map(([label, val]) => (
                  <div key={label} className="rounded-2xl bg-sky-50/70 dark:bg-slate-950/50 border border-sky-100 dark:border-slate-700 p-3.5 text-xs"><div className="font-black text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-300 mb-1">{label}</div><div className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">{val || '—'}</div></div>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl border border-sky-100 dark:border-slate-700 p-3.5"><div className="text-xs font-black text-[#1A1405] dark:text-white mb-2">Home Tutor Attendance Sheet – Page 1</div>{detail.photos?.page1 ? <ProtectedImage role={role} fileId={detail.photos.page1.fileId} alt="Attendance Sheet Page 1" /> : <div className="text-xs text-slate-500">Not available</div>}</div>
                <div className="rounded-2xl border border-sky-100 dark:border-slate-700 p-3.5"><div className="text-xs font-black text-[#1A1405] dark:text-white mb-2">Test & Assessment Record – Page 2</div>{detail.photos?.page2 ? <ProtectedImage role={role} fileId={detail.photos.page2.fileId} alt="Assessment Record Page 2" /> : <div className="text-xs text-slate-500">Not available</div>}</div>
              </div>
              <Notice tone="info">This is an admin-approved monthly record. Only approved reports are visible in the Student Portal.</Notice>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export const StudentPortal: React.FC<StudentProps> = ({ onLogout, onPublicHome, showToast }) => {
  const [dashboard, setDashboard] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [fatal, setFatal] = useState<string | null>(null);
  const [tab, setTab] = useState('dashboard');

  const [attMonth, setAttMonth] = useState(currentIstPeriod().month);
  const [attYear, setAttYear] = useState(currentIstPeriod().year);
  const [attendance, setAttendance] = useState<any | null>(null);
  const [attLoading, setAttLoading] = useState(false);

  const [homework, setHomework] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [workLoading, setWorkLoading] = useState(false);

  const [tests, setTests] = useState<any[]>([]);
  const [testsLoading, setTestsLoading] = useState(false);

  const [reports, setReports] = useState<any[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [openReportId, setOpenReportId] = useState<string | null>(null);

  const [notifications, setNotifications] = useState<any[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);

  const years = [currentIstPeriod().year - 1, currentIstPeriod().year, currentIstPeriod().year + 1];

  const handleAuthError = (err: any) => {
    if (err?.status === 401 || err?.status === 403) { portalSession.clear('STUDENT'); onLogout(); return true; }
    return false;
  };

  const loadDashboard = async (silent = false) => {
    if (!silent) setLoading(true);
    setFatal(null);
    try {
      const data = await portalFetch<any>('/api/student/dashboard', { role: 'STUDENT' });
      setDashboard(data);
    } catch (err: any) {
      if (handleAuthError(err)) return;
      setFatal(err?.message || 'Could not load the Student Portal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadDashboard(); }, []);

  useEffect(() => {
    if (tab === 'attendance') loadAttendance();
  }, [tab, attMonth, attYear]);
  useEffect(() => {
    if (tab === 'homework') loadWork('homework');
    if (tab === 'assignments') loadWork('assignments');
    if (tab === 'tests') loadTests();
    if (tab === 'reports') loadReports();
    if (tab === 'notifications') loadNotifications();
  }, [tab]);

  const loadAttendance = async () => {
    setAttLoading(true);
    try { setAttendance(await portalFetch<any>(`/api/student/attendance?month=${attMonth}&year=${attYear}`, { role: 'STUDENT' })); }
    catch (err: any) { if (!handleAuthError(err)) setAttendance(null); }
    finally { setAttLoading(false); }
  };
  const loadWork = async (kind: 'homework' | 'assignments') => {
    setWorkLoading(true);
    try {
      const data = await portalFetch<any[]>(`/api/student/${kind}`, { role: 'STUDENT' });
      if (kind === 'homework') setHomework(Array.isArray(data) ? data : []); else setAssignments(Array.isArray(data) ? data : []);
    } catch (err: any) { if (!handleAuthError(err)) showToast(err?.message || `Could not load ${kind}.`); }
    finally { setWorkLoading(false); }
  };
  const loadTests = async () => {
    setTestsLoading(true);
    try { const data = await portalFetch<any[]>('/api/student/tests', { role: 'STUDENT' }); setTests(Array.isArray(data) ? data : []); }
    catch (err: any) { if (!handleAuthError(err)) setTests([]); }
    finally { setTestsLoading(false); }
  };
  const loadReports = async () => {
    setReportsLoading(true);
    try { const data = await portalFetch<any[]>('/api/student/monthly-reports', { role: 'STUDENT' }); setReports(Array.isArray(data) ? data : []); }
    catch (err: any) { if (!handleAuthError(err)) setReports([]); }
    finally { setReportsLoading(false); }
  };
  const loadNotifications = async () => {
    setNotifLoading(true);
    try { const data = await portalFetch<any[]>('/api/portal/notifications', { role: 'STUDENT' }); setNotifications(Array.isArray(data) ? data : []); }
    catch (err: any) { if (!handleAuthError(err)) setNotifications([]); }
    finally { setNotifLoading(false); }
  };

  const goTab = (id: string) => {
    if (id === 'logout') { portalSession.clear('STUDENT'); onLogout(); return; }
    setTab(id);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const profile = dashboard?.profile;
  const att = dashboard?.attendance;
  const unread = (dashboard?.notifications || []).filter((n: any) => !n.read_at).length;
  const navItems: ShellNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'My Profile', icon: UserCircle2 },
    { id: 'attendance', label: 'My Attendance', icon: CalendarCheck2 },
    { id: 'homework', label: 'Homework', icon: BookOpenCheck, badge: dashboard?.pendingHomework || 0 },
    { id: 'assignments', label: 'Assignments', icon: FileCheck2 },
    { id: 'tests', label: 'Test Results', icon: Award },
    { id: 'reports', label: 'Monthly Progress Report', icon: ClipboardList },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unread },
    { id: 'logout', label: 'Logout', icon: LogOut },
  ];

  if (loading) return <div className="tw-panel min-h-screen flex items-center justify-center"><LoadingBlock label="Opening Student Portal…" /></div>;
  if (fatal || !profile) {
    return (
      <div className="tw-panel min-h-screen flex items-center justify-center p-4">
        <div className="structural-card !transform-none p-6 max-w-md w-full text-center space-y-3">
          <AlertCircle className="w-9 h-9 text-amber-500 mx-auto" />
          <div className="font-black text-lg text-[#1A1405] dark:text-white">Student Portal Unavailable</div>
          <p className="text-xs text-slate-600 dark:text-slate-300">{fatal || 'Your session is invalid. Please log in again.'}</p>
          <button onClick={onLogout} className="w-full py-3 rounded-2xl tw-goldbtn bg-[#F5B800] text-white font-black text-sm cursor-pointer">Go to Student Login</button>
        </div>
      </div>
    );
  }

  const todayStatus = att?.today?.status === 'PRESENT' ? `Present${att.today.check_in_time ? ` at ${att.today.check_in_time}` : ''}` : att?.today?.status === 'CLASS_NOT_HELD' ? 'Absent' : 'Not marked yet';

  const renderDashboard = () => (
    <div className="space-y-6">
      <div className="tw-panel-hero structural-card !transform-none p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-16 h-16 rounded-3xl bg-white dark:bg-slate-800 border-2 border-sky-200 dark:border-slate-600 flex items-center justify-center shrink-0 shadow-sm"><GraduationCap className="w-8 h-8 text-[#9A6B00]" /></div>
            <div className="min-w-0">
              <div className="tw-serif text-base text-[#FFD24D]">Student Portal</div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#1A1405] dark:text-white leading-tight break-words">Welcome, {profile.studentName}</h1>
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg tw-inkpill bg-[#0A0A0A] text-white">{profile.reqCode}</span>
                <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-sky-100 text-[#0A0A0A] dark:text-[#FFD24D] dark:bg-sky-950/60 dark:text-sky-300 border border-sky-200 dark:border-sky-700">{profile.classBoard || 'Class not set'}</span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-black dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700"><BadgeCheck className="w-3.5 h-3.5" /> Approved Account</span>
              </div>
            </div>
          </div>
          <button onClick={() => goTab('attendance')} className="shrink-0 px-5 py-3.5 rounded-2xl tw-goldbtn bg-[#F5B800] hover:bg-[#FFD24D] text-white font-black text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer"><CalendarCheck2 className="w-5 h-5" /> View My Attendance</button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <StatCard label="Today's Attendance" value={<span className="text-base sm:text-lg">{todayStatus}</span>} hint={formatDateIN(dashboard.today?.date)} icon={CalendarCheck2} tone={att?.today?.status === 'PRESENT' ? 'emerald' : 'sky'} />
        <StatCard label="Monthly Attendance" value={`${att?.summary?.attendancePercentage ?? 0}%`} hint={`${att?.summary?.totalClassesCompleted ?? 0} of ${att?.summary?.totalMarked ?? 0} classes`} icon={TrendingUp} tone="emerald" />
        <StatCard label="Pending Homework" value={dashboard.pendingHomework ?? 0} hint="Not submitted or needs correction" icon={BookOpenCheck} tone={dashboard.pendingHomework > 0 ? 'amber' : 'emerald'} />
        <StatCard label="Upcoming Assignments" value={(dashboard.upcomingAssignments || []).length} hint="Deadline not passed" icon={FileCheck2} tone="indigo" />
        <StatCard label="Latest Test" value={dashboard.latestTests?.[0]?.percentage != null ? `${dashboard.latestTests[0].percentage}%` : '—'} hint={dashboard.latestTests?.[0] ? dashboard.latestTests[0].subject : 'No published tests yet'} icon={Award} tone="sky" />
        <StatCard label="Assigned Tutor" value={<span className="text-sm sm:text-base">{profile.assignedTutorName || 'Not assigned'}</span>} hint={profile.scheduledTiming || ''} icon={Users} tone="slate" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="structural-card !transform-none p-4 sm:p-5">
          <SectionHeader title="Homework & Assignments" subtitle="Work waiting for you" icon={BookOpenCheck} />
          {dashboard.pendingHomework === 0 && (dashboard.upcomingAssignments || []).length === 0 ? (
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-4 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> You are up to date. No pending homework or upcoming assignments.</div>
          ) : (
            <div className="space-y-2.5">
              {(dashboard.upcomingAssignments || []).map((a: any) => (
                <button key={a.id} onClick={() => goTab('assignments')} className="w-full text-left rounded-2xl border border-sky-100 dark:border-slate-700 bg-sky-50/60 dark:bg-slate-950/40 p-3.5 hover:border-sky-300 transition-colors cursor-pointer">
                  <div className="flex items-center justify-between gap-2"><div className="font-black text-sm text-[#1A1405] dark:text-white">{a.title}</div><span className="shrink-0 text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">Due {formatDateIN(a.due_date)}</span></div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">{a.subject} • Assignment</div>
                </button>
              ))}
              {dashboard.pendingHomework > 0 && <button onClick={() => goTab('homework')} className="w-full rounded-2xl border-2 border-dashed border-amber-300 dark:border-amber-700 bg-amber-50/60 dark:bg-amber-950/30 p-3.5 text-xs font-black text-amber-900 dark:text-amber-200 cursor-pointer">{dashboard.pendingHomework} homework item(s) pending. Open Homework →</button>}
            </div>
          )}
        </div>
        <div className="structural-card !transform-none p-4 sm:p-5">
          <SectionHeader title="Latest Published Test Results" subtitle="Only results published by the admin are shown" icon={Award} actions={<button onClick={() => goTab('tests')} className="text-xs font-black text-[#9A6B00] hover:underline cursor-pointer">View all</button>} />
          {(dashboard.latestTests || []).length === 0 ? <div className="text-xs text-slate-500 dark:text-slate-400 py-3">No published test results yet.</div> : (
            <div className="space-y-2.5">
              {dashboard.latestTests.map((t: any) => (
                <div key={t.id} className="rounded-2xl border border-sky-100 dark:border-slate-700 bg-white dark:bg-slate-950/40 p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0"><div className="font-black text-sm text-[#1A1405] dark:text-white truncate">{t.title}</div><div className="text-xs text-slate-600 dark:text-slate-300">{t.subject} • {formatDateIN(t.testDate)}</div></div>
                  <div className="text-right shrink-0"><div className="font-black text-lg text-[#9A6B00]">{t.percentage}%</div><div className="text-[11px] text-slate-500">{t.marksObtained}/{t.maxMarks}</div></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {dashboard.latestApprovedReport && (
        <div className="structural-card !transform-none p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div><div className="font-black text-sm text-[#1A1405] dark:text-white flex items-center gap-2"><ClipboardList className="w-4 h-4 text-[#9A6B00]" /> Latest Approved Monthly Progress Report</div><div className="text-xs text-slate-600 dark:text-slate-300 mt-1">{MONTHS[dashboard.latestApprovedReport.month - 1]} {dashboard.latestApprovedReport.year} is available.</div></div>
          <button onClick={() => { setOpenReportId(dashboard.latestApprovedReport.id); goTab('reports'); }} className="shrink-0 px-4 py-2.5 rounded-2xl tw-inkpill bg-[#0A0A0A] hover:bg-[#1D1508] text-white text-xs font-black cursor-pointer">Open Report</button>
        </div>
      )}
    </div>
  );

  const renderProfile = () => (
    <div className="space-y-5">
      <SectionHeader title="My Profile" subtitle="Your student and guardian details from the admin record. These cannot be changed from the portal." icon={UserCircle2} />
      <div className="structural-card !transform-none p-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-sky-100 dark:border-slate-700">
          <div className="w-20 h-20 rounded-3xl bg-sky-100 dark:bg-slate-800 flex items-center justify-center shrink-0"><GraduationCap className="w-9 h-9 text-[#9A6B00]" /></div>
          <div><h3 className="text-xl font-black text-[#1A1405] dark:text-white">{profile.studentName}</h3><div className="flex flex-wrap gap-2 mt-1.5"><span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg tw-inkpill bg-[#0A0A0A] text-white">{profile.reqCode}</span><span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-black">Approved Account</span></div></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-5 text-xs">
          {[
            ['Class / Board', profile.classBoard || '—'], ['Subjects', (profile.subjects || []).join(', ') || '—'], ['Area', profile.area || 'India'],
            ['Scheduled Timing', profile.scheduledTiming || '—'], ['Assigned Tutor', profile.assignedTutorName || 'Not assigned'], ['Parent / Guardian', profile.guardianName || '—'],
            ['Guardian Email', profile.guardianEmail || '—'], ['Guardian Mobile', profile.guardianMobile || '—'], ['Portal Access', 'Student / authorized parent-guardian only'],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-sky-50/70 dark:bg-slate-950/60 border border-sky-100 dark:border-slate-700 p-3.5"><div className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400">{label}</div><div className="font-bold text-slate-800 dark:text-slate-100 mt-1 break-words">{value}</div></div>
          ))}
        </div>
      </div>
      <Notice tone="info">Your Student ID cannot be changed. Contact the admin if any information is wrong. Minors do not need to upload Aadhaar or government identity documents for this portal.</Notice>
    </div>
  );

  const renderAttendance = () => {
    const s = attendance?.summary;
    return (
      <div className="space-y-5">
        <SectionHeader title="My Attendance" subtitle="Read-only attendance history for your classes. Only your own records are visible." icon={CalendarCheck2} />
        <div className="structural-card !transform-none p-4 flex flex-col sm:flex-row sm:items-end gap-3">
          <div><label className="block text-xs font-black mb-1">Month</label><select value={attMonth} onChange={(e) => setAttMonth(Number(e.target.value))} className="px-3 py-2.5 rounded-2xl bg-white dark:bg-slate-950 border-2 border-sky-100 dark:border-slate-700 text-xs font-bold">{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></div>
          <div><label className="block text-xs font-black mb-1">Year</label><select value={attYear} onChange={(e) => setAttYear(Number(e.target.value))} className="px-3 py-2.5 rounded-2xl bg-white dark:bg-slate-950 border-2 border-sky-100 dark:border-slate-700 text-xs font-bold">{years.map((y) => <option key={y} value={y}>{y}</option>)}</select></div>
        </div>
        {attLoading ? <LoadingBlock /> : attendance ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <StatCard label="Total Classes Marked" value={s?.totalMarked ?? 0} tone="sky" />
              <StatCard label="Classes Attended" value={s?.presentDays ?? 0} tone="emerald" />
              <StatCard label="Absent" value={s?.notHeldDays ?? 0} tone="amber" />
              <StatCard label="Total Completed" value={s?.totalClassesCompleted ?? 0} tone="indigo" />
              <StatCard label="Attendance %" value={`${s?.attendancePercentage ?? 0}%`} tone="emerald" />
            </div>
            <div className="structural-card !transform-none p-4 sm:p-5">
              <div className="font-black text-sm text-[#1A1405] dark:text-white mb-3">{MONTHS[attMonth - 1]} {attYear} – Attendance History</div>
              {attendance.records.length === 0 ? <EmptyState icon={CalendarDays} title="No attendance recorded for this month" /> : (
                <div className="space-y-2">
                  {attendance.records.map((r: any) => (
                    <div key={r.id} className="rounded-2xl border border-sky-100 dark:border-slate-700 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-3">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${r.status === 'PRESENT' ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700' : 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700'}`}>{r.status === 'PRESENT' ? 'Present' : 'Absent'}</span>
                        <div><div className="font-black text-[#1A1405] dark:text-white">{formatDateIN(r.attendance_date)}</div><div className="text-slate-600 dark:text-slate-300 mt-0.5">{r.status === 'PRESENT' ? `Completed class${r.check_in_time ? ` • Time in ${r.check_in_time}` : ''}${r.check_out_time ? ` • Time out ${r.check_out_time}` : ''}` : `Reason: ${r.reason || 'Not given'}`}</div></div>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 sm:text-right shrink-0"><Clock className="w-3.5 h-3.5 inline mr-1" />Saved {formatDateTimeIN(r.created_at)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <Notice tone="info">Students cannot modify attendance. A completed class is counted only when the tutor marks it PRESENT. Contact the admin if a record looks wrong.</Notice>
          </>
        ) : null}
      </div>
    );
  };

  const renderTests = () => {
    const chrono = [...tests].sort((a, b) => String(a.testDate).localeCompare(String(b.testDate)));
    return (
      <div className="space-y-5">
        <SectionHeader title="Test Results" subtitle="Only results approved and published by the admin are shown." icon={Award} />
        {testsLoading ? <LoadingBlock /> : tests.length === 0 ? <EmptyState icon={Award} title="No published test results yet" hint="Your tutor adds marks. The admin reviews and publishes them." /> : (
          <>
            <div className="structural-card !transform-none p-4 sm:p-5">
              <div className="font-black text-sm text-[#1A1405] dark:text-white mb-1 flex items-center gap-2"><TrendingUp className="w-4 h-4 text-[#9A6B00]" /> Performance History</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-4">Percentage over your published tests, in date order.</div>
              <div className="flex items-end gap-3 h-48 overflow-x-auto pb-2">
                {chrono.map((t) => {
                  const pct = Math.max(0, Math.min(100, Number(t.percentage || 0)));
                  return (
                    <div key={t.id} className="flex flex-col items-center justify-end h-full min-w-[58px] flex-1 max-w-[90px]">
                      <div className="text-[11px] font-black text-[#1A1405] dark:text-white mb-1">{pct}%</div>
                      <div className="w-full bg-sky-100 dark:bg-slate-800 rounded-t-xl flex items-end overflow-hidden" style={{ height: '130px' }}>
                        <div className={`w-full rounded-t-xl ${pct >= 75 ? 'bg-emerald-500' : pct >= 40 ? 'tw-goldbtn bg-[#F5B800]' : 'bg-amber-400'}`} style={{ height: `${Math.max(4, pct)}%` }} />
                      </div>
                      <div className="text-[10px] font-bold text-slate-600 dark:text-slate-300 text-center mt-1.5 line-clamp-2">{t.subject}</div>
                      <div className="text-[9px] text-slate-400 whitespace-nowrap">{formatDateIN(t.testDate)}</div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="space-y-4">
              {tests.map((t) => (
                <div key={t.id} className="structural-card !transform-none p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div><div className="font-black text-base text-[#1A1405] dark:text-white">{t.title}</div><div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{t.subject}{t.chapter ? ` • ${t.chapter}` : ''} • {formatDateIN(t.testDate)}</div></div>
                    <span className="shrink-0 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-black self-start">Published</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div className="rounded-xl bg-sky-50 dark:bg-slate-950/60 border border-sky-100 dark:border-slate-700 p-3"><div className="text-[10px] font-black uppercase text-slate-500">Maximum Marks</div><div className="font-black text-lg mt-0.5">{t.maxMarks}</div></div>
                    <div className="rounded-xl bg-sky-50 dark:bg-slate-950/60 border border-sky-100 dark:border-slate-700 p-3"><div className="text-[10px] font-black uppercase text-slate-500">Marks Obtained</div><div className="font-black text-lg mt-0.5">{t.marksObtained}</div></div>
                    <div className="rounded-xl bg-sky-50 dark:bg-slate-950/60 border border-sky-100 dark:border-slate-700 p-3"><div className="text-[10px] font-black uppercase text-slate-500">Percentage</div><div className="font-black text-lg mt-0.5 text-[#9A6B00]">{t.percentage}%</div></div>
                    <div className="rounded-xl bg-sky-50 dark:bg-slate-950/60 border border-sky-100 dark:border-slate-700 p-3"><div className="text-[10px] font-black uppercase text-slate-500">Grade / Remarks</div><div className="font-bold mt-1 break-words">{t.gradeRemarks || '—'}</div></div>
                  </div>
                  {(t.tutorFeedback || t.keyStrengths || t.weakAreas || t.improvementPlan || t.syllabusCoverage || t.conceptualClarity) && (
                    <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-700 p-3.5 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                      {t.tutorFeedback && <div><strong>Tutor feedback:</strong> {t.tutorFeedback}</div>}
                      {t.syllabusCoverage && <div><strong>Syllabus coverage:</strong> {t.syllabusCoverage}</div>}
                      {t.conceptualClarity && <div><strong>Conceptual clarity:</strong> {t.conceptualClarity}</div>}
                      {t.keyStrengths && <div><strong>Strengths:</strong> {t.keyStrengths}</div>}
                      {t.weakAreas && <div><strong>Weak areas:</strong> {t.weakAreas}</div>}
                      {t.improvementPlan && <div><strong>Improvement plan:</strong> {t.improvementPlan}</div>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    );
  };

  const renderReports = () => (
    <div className="space-y-5">
      <SectionHeader title="Monthly Progress Report" subtitle="Only admin-approved monthly reports are available. You can view the summary, both uploaded pages and download the PDF." icon={ClipboardList} />
      {reportsLoading ? <LoadingBlock /> : reports.length === 0 ? <EmptyState icon={ClipboardList} title="No approved monthly reports yet" hint="Your tutor submits the monthly report and the admin approves it before it appears here." /> : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reports.map((r) => (
            <div key={r.id} className="structural-card !transform-none p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <div><div className="font-black text-lg text-[#1A1405] dark:text-white">{r.monthName} {r.year}</div><div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">Report {r.reportCode}</div></div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-black border bg-emerald-100 text-emerald-800 border-emerald-300">APPROVED</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 mt-3 text-xs">
                <div className="rounded-xl bg-sky-50 dark:bg-slate-950/60 border border-sky-100 dark:border-slate-700 p-3"><div className="text-[10px] font-black uppercase text-slate-500">Classes Completed</div><div className="font-black text-lg mt-0.5">{r.totalClasses}</div></div>
                <div className="rounded-xl bg-sky-50 dark:bg-slate-950/60 border border-sky-100 dark:border-slate-700 p-3"><div className="text-[10px] font-black uppercase text-slate-500">Approved On</div><div className="font-bold mt-1">{formatDateIN(String(r.reviewedAt || '').slice(0, 10))}</div></div>
              </div>
              <button type="button" onClick={() => setOpenReportId(r.id)} className="mt-3 w-full py-3 rounded-2xl tw-inkpill bg-[#0A0A0A] hover:bg-[#1D1508] text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"><FileText className="w-4 h-4" /> View Approved Monthly Progress Report</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderNotifications = () => (
    <div className="space-y-5">
      <SectionHeader title="Notifications" subtitle="Admin notices (meetings, holidays, how to improve) plus homework, assignment feedback and approved reports." icon={Bell} />
      {notifLoading ? <LoadingBlock /> : notifications.length === 0 ? <EmptyState icon={Bell} title="No notifications yet" /> : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <div key={n.id} className={`structural-card !transform-none p-4 flex items-start justify-between gap-3 ${n.read_at ? '' : 'border-2 !border-sky-300 dark:!border-sky-700'}`}>
              <div className="min-w-0"><div className="font-black text-sm text-[#1A1405] dark:text-white flex items-center gap-2">{!n.read_at && <span className="w-2 h-2 rounded-full tw-goldbtn bg-[#F5B800] inline-block" />}{n.title}</div>{n.body && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{n.body}</p>}<div className="text-[10px] text-slate-400 mt-1.5">{formatDateTimeIN(n.created_at)}</div></div>
              {!n.read_at && <button onClick={async () => { try { await portalFetch(`/api/portal/notifications/${n.id}/read`, { role: 'STUDENT', method: 'PATCH', body: {} }); setNotifications((p) => p.map((x) => x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)); loadDashboard(true); } catch { /* ignore */ } }} className="shrink-0 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0A0A0A] dark:text-[#FFD24D] dark:bg-sky-950/60 dark:text-sky-300 border border-sky-200 dark:border-sky-700 text-[11px] font-black cursor-pointer">Mark read</button>}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <PortalShell
      badge="STUDENT PORTAL"
      title={profile.studentName}
      subtitle={profile.reqCode}
      userName={profile.studentName}
      userMeta={`${profile.reqCode} • ${profile.classBoard || 'Student'}`}
      navItems={navItems}
      activeTab={tab}
      onTab={goTab}
      onLogout={() => { portalSession.clear('STUDENT'); onLogout(); }}
      onPublicHome={onPublicHome}
      onRefresh={() => loadDashboard(true)}
    >
      {tab === 'dashboard' && renderDashboard()}
      {tab === 'profile' && renderProfile()}
      {tab === 'attendance' && renderAttendance()}
      {tab === 'homework' && (
        <div className="space-y-5">
          <SectionHeader title="Homework" subtitle="View homework, download attachments and upload your answer as PDF or image." icon={BookOpenCheck} />
          {workLoading ? <LoadingBlock /> : homework.length === 0 ? <EmptyState icon={BookOpenCheck} title="No homework yet" hint="New homework from your tutor will appear here." /> : (
            <div className="space-y-4">{homework.map((h) => <WorkItem key={h.id} item={h} kind="homework" showToast={showToast} onDone={() => { loadWork('homework'); loadDashboard(true); }} />)}</div>
          )}
        </div>
      )}
      {tab === 'assignments' && (
        <div className="space-y-5">
          <SectionHeader title="Assignments" subtitle="Read instructions, download attachments and submit before the deadline." icon={FileCheck2} />
          {workLoading ? <LoadingBlock /> : assignments.length === 0 ? <EmptyState icon={FileCheck2} title="No assignments yet" hint="New assignments from your tutor will appear here." /> : (
            <div className="space-y-4">{assignments.map((a) => <WorkItem key={a.id} item={a} kind="assignments" showToast={showToast} onDone={() => { loadWork('assignments'); loadDashboard(true); }} />)}</div>
          )}
        </div>
      )}
      {tab === 'tests' && renderTests()}
      {tab === 'reports' && renderReports()}
      {tab === 'notifications' && renderNotifications()}
      {openReportId && <ReportDetailModal role="STUDENT" reportId={openReportId} onClose={() => setOpenReportId(null)} />}
    </PortalShell>
  );
};
