import React, { useEffect, useState } from 'react';
import {
  BookOpenCheck, FileCheck2, Award, TrendingUp, IndianRupee, RefreshCw, Loader2, Eye, CheckCircle2,
  Clock, GraduationCap, ClipboardList, Wallet, BarChart3, Users,
} from 'lucide-react';
import {
  portalFetch, formatDateIN, formatDateTimeIN, formatINR, statusLabel, reportStatusClass, MONTHS, currentIstPeriod,
} from '../../services/portalApi';
import { SectionHeader, StatCard, Notice, LoadingBlock, EmptyState } from '../portal/shared';

const inp = 'w-full px-3 py-2.5 rounded-2xl bg-white dark:bg-slate-950 border-2 border-sky-100 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#F5B800]';
const lbl = 'block text-[11px] font-black text-slate-600 dark:text-slate-300 mb-1';

// ======================================================
// HOMEWORK / ASSIGNMENTS / TESTS – ADMIN MONITOR
// ======================================================

export const AdminAcademics: React.FC<{ mode: 'homework' | 'assignments' | 'tests'; showToast: (m: string) => void }> = ({ mode, showToast }) => {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const isTests = mode === 'tests';
  const titleText = mode === 'homework' ? 'Homework Management' : mode === 'assignments' ? 'Assignment Management' : 'Test & Results';
  const Icon = mode === 'homework' ? BookOpenCheck : mode === 'assignments' ? FileCheck2 : Award;

  const load = async () => {
    setLoading(true); setError(null);
    try { const data = await portalFetch<any[]>(`/api/admin/${mode}`, { role: 'ADMIN' }); setItems(Array.isArray(data) ? data : []); }
    catch (err: any) { setError(err?.message || `Could not load ${mode}.`); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [mode]);

  const togglePublish = async (t: any) => {
    setBusyId(t.id);
    try {
      await portalFetch(`/api/admin/tests/${t.id}/publish`, { role: 'ADMIN', method: 'PATCH', body: { published: !t.published } });
      showToast(!t.published ? 'Test result published. The student can now see it.' : 'Test result unpublished. The student can no longer see it.');
      await load();
    } catch (err: any) { showToast(err?.message || 'Could not update publication.'); }
    finally { setBusyId(null); }
  };

  return (
    <div className="space-y-5">
      <SectionHeader title={titleText} subtitle={isTests ? 'Monitor every test entered by tutors and approve publication. Students see only published results.' : `Monitor all ${mode} issued by tutors, with student submission status.`} icon={Icon} actions={<button onClick={load} className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs font-bold text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-200 flex items-center gap-1.5 cursor-pointer"><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>} />
      {error && <Notice tone="error">{error}</Notice>}
      {loading ? <LoadingBlock /> : items.length === 0 ? <EmptyState icon={Icon} title={`No ${mode} records yet`} hint="Records created by tutors will appear here." /> : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="structural-card !transform-none p-4 sm:p-5">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {!isTests && <span className="font-mono text-[11px] font-black px-2 py-0.5 rounded-lg tw-inkpill bg-[#0A0A0A] text-white">{item.reqCode || item.student_id}</span>}
                    <span className="font-black text-base text-[#1A1405] dark:text-white">{item.title}</span>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-sky-100 text-[#0A0A0A] dark:text-[#FFD24D] dark:bg-sky-950/60 dark:text-sky-300">{item.subject}</span>
                    {isTests && <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${item.published ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700' : 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700'}`}>{item.published ? 'Published' : 'Draft – not visible to student'}</span>}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 mt-1.5">
                    {isTests ? (
                      <><strong>Student:</strong> {item.studentName} ({item.reqCode}) • <strong>Tutor:</strong> {item.tutorName} ({item.tutorId}) • <strong>Date:</strong> {formatDateIN(item.testDate)} • <strong>Chapter:</strong> {item.chapter || '—'} • <strong>Marks:</strong> {item.marksObtained}/{item.maxMarks} ({item.percentage == null ? '—' : `${item.percentage}%`}){item.gradeRemarks ? ` • Grade: ${item.gradeRemarks}` : ''}</>
                    ) : (
                      <><strong>Student:</strong> {item.studentName} ({item.reqCode || item.student_id}) • <strong>Tutor:</strong> {item.tutor_id} • <strong>Due:</strong> {formatDateIN(item.due_date)} • <strong>Created:</strong> {formatDateTimeIN(item.created_at)}</>
                    )}
                  </div>
                  {!isTests && <div className="text-xs text-slate-600 dark:text-slate-300 mt-1"><strong>Submission:</strong> {item.submission ? `${statusLabel(item.submission.status)} on ${formatDateTimeIN(item.submission.submitted_at)}${item.submission.tutor_feedback ? ` • Feedback: ${item.submission.tutor_feedback}` : ''}` : 'Not submitted yet'}</div>}
                  {isTests && item.tutorFeedback && <div className="text-xs text-slate-600 dark:text-slate-300 mt-1"><strong>Tutor feedback:</strong> {item.tutorFeedback}</div>}
                </div>
                {isTests && (
                  <button onClick={() => togglePublish(item)} disabled={busyId === item.id} className={`shrink-0 px-4 py-2.5 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer ${item.published ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-2 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800' : 'bg-emerald-600 hover:bg-emerald-700 text-white'}`}>
                    {busyId === item.id ? <Loader2 className="w-4 h-4 animate-spin" /> : item.published ? <Eye className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />} {item.published ? 'Unpublish' : 'Approve & Publish Result'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ======================================================
// STUDENT PROGRESS OVERVIEW
// ======================================================

export const AdminProgressManager: React.FC = () => {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    setLoading(true); setError(null);
    try { const data = await portalFetch<any[]>('/api/admin/progress', { role: 'ADMIN' }); setRows(Array.isArray(data) ? data : []); }
    catch (err: any) { setError(err?.message || 'Could not load student progress.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  const now = currentIstPeriod();
  return (
    <div className="space-y-5">
      <SectionHeader title="Student Progress" subtitle={`Attendance, published test average, approved monthly reports and pending homework for ${MONTHS[now.month - 1]} ${now.year}.`} icon={TrendingUp} actions={<button onClick={load} className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs font-bold text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-200 flex items-center gap-1.5 cursor-pointer"><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>} />
      {error && <Notice tone="error">{error}</Notice>}
      {loading ? <LoadingBlock /> : rows.length === 0 ? <EmptyState icon={BarChart3} title="No student profiles yet" hint="Create student profiles and assignments first." /> : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {rows.map((r) => (
            <div key={r.studentId} className="structural-card !transform-none p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0"><div className="font-black text-lg text-[#1A1405] dark:text-white truncate">{r.studentName}</div><div className="flex flex-wrap gap-1.5 mt-1"><span className="font-mono text-[11px] font-black px-2 py-0.5 rounded-lg tw-inkpill bg-[#0A0A0A] text-white">{r.reqCode}</span><span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-sky-50 dark:bg-slate-800 border border-sky-100 dark:border-slate-700">{r.classBoard || 'Class not set'}</span></div><div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Tutor: {r.tutorName} {r.tutorId ? `(${r.tutorId})` : ''}</div></div>
                <span className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-black border ${reportStatusClass(r.latestReportStatus)}`}>{statusLabel(r.latestReportStatus)}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-800 p-2.5"><div className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-300">Attendance</div><div className="font-black text-lg mt-0.5">{r.attendance.attendancePercentage}%</div><div className="text-[10px] opacity-75">{r.attendance.totalClassesCompleted} completed • {r.attendance.notHeldDays} absent</div></div>
                <div className="rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-800 p-2.5"><div className="text-[10px] font-black uppercase text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-300">Avg Published Tests</div><div className="font-black text-lg mt-0.5">{r.averageTestPercentage == null ? '—' : `${r.averageTestPercentage}%`}</div><div className="text-[10px] opacity-75">{r.publishedTests} published test(s)</div></div>
                <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-800 p-2.5"><div className="text-[10px] font-black uppercase text-indigo-700 dark:text-indigo-300">Approved Reports</div><div className="font-black text-lg mt-0.5">{r.approvedReports}</div><div className="text-[10px] opacity-75">{r.latestReportPeriod || 'No report yet'}</div></div>
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-800 p-2.5"><div className="text-[10px] font-black uppercase text-amber-800 dark:text-amber-300">Pending Homework</div><div className="font-black text-lg mt-0.5">{r.pendingHomework}</div><div className="text-[10px] opacity-75">{r.reportReadyForReview ? 'Report awaiting review' : 'No report waiting'}</div></div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ======================================================
// SALARY & PAYMENTS
// ======================================================

export const AdminPaymentsManager: React.FC<{ showToast: (m: string) => void }> = ({ showToast }) => {
  const now = currentIstPeriod();
  const [month, setMonth] = useState(now.month);
  const [year, setYear] = useState(now.year);
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const years = [now.year - 1, now.year, now.year + 1];

  const load = async () => {
    setLoading(true); setError(null);
    try { setData(await portalFetch<any>(`/api/admin/payroll?month=${month}&year=${year}`, { role: 'ADMIN' })); }
    catch (err: any) { setError(err?.message || 'Could not load payroll.'); setData(null); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [month, year]);

  const setStatus = async (row: any, status: 'PAID' | 'PENDING') => {
    let notes = row.notes || '';
    if (status === 'PAID') {
      const input = window.prompt(`Mark ${formatINR(row.totalFee)} as PAID to ${row.tutorName} (${row.tutorId})?\n\nPayment note / reference (optional):`, notes);
      if (input === null) return;
      notes = input;
    } else if (!window.confirm(`Mark payment for ${row.tutorName} (${row.tutorId}) as PENDING?`)) return;
    setBusyId(row.tutorId);
    try {
      await portalFetch('/api/admin/payroll', { role: 'ADMIN', method: 'PATCH', body: { tutorId: row.tutorId, month, year, status, notes } });
      showToast(status === 'PAID' ? `Payment marked PAID for ${row.tutorId}.` : `Payment marked PENDING for ${row.tutorId}.`);
      await load();
    } catch (err: any) { showToast(err?.message || 'Could not update payment.'); }
    finally { setBusyId(null); }
  };

  return (
    <div className="space-y-5">
      <SectionHeader title="Salary & Payments" subtitle="Payable amounts use only APPROVED monthly reports for the selected month. Mark a tutor's payment as paid after you transfer the amount." icon={IndianRupee} actions={<button onClick={load} className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs font-bold text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-200 flex items-center gap-1.5 cursor-pointer"><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>} />
      {error && <Notice tone="error">{error}</Notice>}
      <div className="structural-card !transform-none p-4 flex flex-col sm:flex-row gap-3 sm:items-end">
        <div><label className={lbl}>Month</label><select value={month} onChange={(e) => setMonth(Number(e.target.value))} className={inp}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></div>
        <div><label className={lbl}>Year</label><select value={year} onChange={(e) => setYear(Number(e.target.value))} className={inp}>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select></div>
      </div>
      {loading ? <LoadingBlock /> : data ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-2xl">
            <StatCard label="Tutors with Approved Reports" value={data.rows.length} tone="sky" icon={Users} />
            <StatCard label="Total Payable (Approved)" value={formatINR(data.total)} tone="emerald" icon={Wallet} />
            <StatCard label="Paid Tutors" value={data.rows.filter((r: any) => r.status === 'PAID').length} tone="indigo" icon={CheckCircle2} />
          </div>
          {data.rows.length === 0 ? <EmptyState icon={IndianRupee} title={`No approved monthly reports for ${data.monthName} ${data.year}`} hint="Payroll rows appear after you approve a tutor's monthly report for this month." /> : (
            <div className="structural-card !transform-none overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[780px]">
                  <thead className="tw-inkpill bg-[#0A0A0A] text-white text-[10px] uppercase"><tr><th className="px-4 py-3">Tutor</th><th className="px-4 py-3">Approved Reports</th><th className="px-4 py-3">Approved Classes</th><th className="px-4 py-3">Payable Amount</th><th className="px-4 py-3">Payment Status</th><th className="px-4 py-3 text-right">Action</th></tr></thead>
                  <tbody className="divide-y divide-sky-50 dark:divide-slate-800">
                    {data.rows.map((r: any) => (
                      <tr key={r.tutorId} className="bg-white dark:bg-slate-900/40">
                        <td className="px-4 py-3"><div className="font-black text-[#1A1405] dark:text-white">{r.tutorName}</div><div className="font-mono text-[10px] text-[#9A6B00]">{r.tutorId}</div></td>
                        <td className="px-4 py-3 font-bold">{r.reportsCount}</td>
                        <td className="px-4 py-3 font-bold">{r.totalClasses}</td>
                        <td className="px-4 py-3 font-black text-base text-[#1A1405] dark:text-white">{formatINR(r.totalFee)}</td>
                        <td className="px-4 py-3"><span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${r.status === 'PAID' ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700' : 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700'}`}>{r.status === 'PAID' ? 'PAID' : 'PENDING'}</span>{r.paidAt && <div className="text-[10px] text-slate-500 mt-1">{formatDateTimeIN(r.paidAt)}</div>}{r.notes && <div className="text-[10px] text-slate-500 mt-0.5 max-w-[180px] truncate" title={r.notes}>{r.notes}</div>}</td>
                        <td className="px-4 py-3 text-right">{r.status === 'PAID' ? <button onClick={() => setStatus(r, 'PENDING')} disabled={busyId === r.tutorId} className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border-2 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800 text-[11px] font-black disabled:opacity-60 cursor-pointer">Mark Pending</button> : <button onClick={() => setStatus(r, 'PAID')} disabled={busyId === r.tutorId} className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer">{busyId === r.tutorId ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />} Mark Paid</button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <Notice tone="info">Amount = sum of Total Fee Payable from APPROVED monthly reports for {data.monthName} {data.year}. Changes are recorded in the audit log and the tutor receives an in-app notification.</Notice>
        </>
      ) : null}
    </div>
  );
};
