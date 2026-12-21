import React, { useEffect, useState } from 'react';
import {
  CalendarCheck2, ClipboardList, Search, RefreshCw, Edit3, X, Save, Loader2, CheckCircle2, AlertTriangle,
  FileText, Download, Image as ImageIcon, Clock, Filter,
} from 'lucide-react';
import {
  portalFetch, formatDateIN, formatDateTimeIN, formatINR, statusLabel, reportStatusClass, MONTHS, currentIstPeriod,
  downloadReportPdf, downloadProtectedFile,
} from '../../services/portalApi';
import {
  SectionHeader, StatCard, Notice, LoadingBlock, EmptyState, PhotoViewerModal, ProtectedImage,
} from '../portal/shared';

const inp = 'w-full px-3 py-2.5 rounded-2xl bg-white dark:bg-slate-950 border-2 border-sky-100 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#F5B800]';
const lbl = 'block text-[11px] font-black text-slate-600 dark:text-slate-300 mb-1';

// ======================================================
// DAILY ATTENDANCE ADMIN
// ======================================================

export const AdminAttendanceManager: React.FC<{ showToast: (m: string) => void }> = ({ showToast }) => {
  const now = currentIstPeriod();
  const [from, setFrom] = useState(`${now.year}-${String(now.month).padStart(2, '0')}-01`);
  const [to, setTo] = useState(new Date(now.year, now.month, 0).toISOString().slice(0, 10));
  const [tutorId, setTutorId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<any | null>(null);
  const [eStatus, setEStatus] = useState('PRESENT');
  const [eIn, setEIn] = useState('');
  const [eOut, setEOut] = useState('');
  const [eTopic, setETopic] = useState('');
  const [eReason, setEReason] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true); setError(null);
    try {
      const q = new URLSearchParams();
      if (from) q.set('from', from);
      if (to) q.set('to', to);
      if (tutorId.trim()) q.set('tutorId', tutorId.trim());
      if (studentId.trim()) q.set('studentId', studentId.trim());
      const data = await portalFetch<any[]>(`/api/admin/attendance?${q.toString()}`, { role: 'ADMIN' });
      setRecords(Array.isArray(data) ? data : []);
    } catch (err: any) { setError(err?.message || 'Could not load attendance.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const openEdit = (r: any) => {
    setEditing(r); setEStatus(r.status); setEIn(r.check_in_time || ''); setEOut(r.check_out_time || ''); setETopic(r.topic_covered || ''); setEReason('');
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (eReason.trim().length < 3) { setError('A correction reason is required.'); return; }
    setSaving(true); setError(null);
    try {
      await portalFetch(`/api/admin/attendance/${editing.id}`, {
        role: 'ADMIN', method: 'PATCH',
        body: { status: eStatus, checkInTime: eIn, checkOutTime: eOut, topicCovered: eTopic, reason: eReason },
      });
      showToast('Attendance corrected. The reason and before/after values are saved in the audit log.');
      setEditing(null);
      await load();
    } catch (err: any) { setError(err?.message || 'Could not correct attendance.'); }
    finally { setSaving(false); }
  };

  const presentCount = records.filter((r) => r.status === 'PRESENT').length;

  return (
    <div className="space-y-5">
      <SectionHeader title="Daily Attendance" subtitle="View attendance across all tutors and students. Admins can correct a record with a mandatory reason; the change is written to the audit log." icon={CalendarCheck2} actions={<button onClick={load} className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs font-bold text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-200 flex items-center gap-1.5 cursor-pointer"><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>} />
      {error && <Notice tone="error">{error}</Notice>}
      <div className="structural-card !transform-none p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div><label className={lbl}>From Date</label><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={inp} /></div>
        <div><label className={lbl}>To Date</label><input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={inp} /></div>
        <div><label className={lbl}>Tutor ID</label><input value={tutorId} onChange={(e) => setTutorId(e.target.value.toUpperCase())} placeholder="Example: TW-0001" className={`${inp} font-mono`} /></div>
        <div><label className={lbl}>Student ID / HW ID</label><input value={studentId} onChange={(e) => setStudentId(e.target.value.toUpperCase())} placeholder="Example: HW01" className={`${inp} font-mono`} /></div>
        <button onClick={load} className="py-2.5 px-4 rounded-2xl tw-goldbtn bg-[#F5B800] hover:bg-[#FFD24D] text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"><Search className="w-4 h-4" /> Apply Filters</button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-xl">
        <StatCard label="Records Shown" value={records.length} tone="sky" />
        <StatCard label="Present / Completed" value={presentCount} tone="emerald" />
        <StatCard label="Absent" value={records.length - presentCount} tone="amber" />
      </div>
      {loading ? <LoadingBlock /> : records.length === 0 ? <EmptyState icon={CalendarCheck2} title="No attendance records for these filters" /> : (
        <div className="structural-card !transform-none overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[840px]">
              <thead className="tw-inkpill bg-[#0A0A0A] text-white text-[10px] uppercase"><tr><th className="px-3 py-3">Date</th><th className="px-3 py-3">Student</th><th className="px-3 py-3">Tutor</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Time In / Out</th><th className="px-3 py-3">Reason / Topic</th><th className="px-3 py-3 text-right">Action</th></tr></thead>
              <tbody className="divide-y divide-sky-50 dark:divide-slate-800">
                {records.map((r) => (
                  <tr key={r.id} className="bg-white dark:bg-slate-900/40">
                    <td className="px-3 py-3 font-bold whitespace-nowrap">{formatDateIN(r.attendance_date)}</td>
                    <td className="px-3 py-3"><div className="font-black text-[#1A1405] dark:text-white">{r.studentName}</div><div className="font-mono text-[10px] text-[#9A6B00]">{r.student_id}</div></td>
                    <td className="px-3 py-3"><div className="font-bold">{r.tutorName}</div><div className="font-mono text-[10px] text-slate-500">{r.tutor_id}</div></td>
                    <td className="px-3 py-3"><span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${r.status === 'PRESENT' ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700' : 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700'}`}>{r.status === 'PRESENT' ? 'Present' : 'Absent'}</span></td>
                    <td className="px-3 py-3 whitespace-nowrap">{r.check_in_time || '—'} / {r.check_out_time || '—'}</td>
                    <td className="px-3 py-3 max-w-[220px]"><div className="truncate" title={r.reason || r.topic_covered || ''}>{r.reason || r.topic_covered || '—'}</div></td>
                    <td className="px-3 py-3 text-right"><button onClick={() => openEdit(r)} className="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0A0A0A] dark:text-[#FFD24D] dark:bg-sky-950/60 dark:text-sky-300 border border-sky-200 dark:border-sky-700 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"><Edit3 className="w-3 h-3" /> Correct</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {editing && (
        <div className="fixed inset-0 z-[60] bg-slate-950/70 p-3 sm:p-6 flex items-center justify-center" onClick={() => setEditing(null)}>
          <form onSubmit={saveEdit} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border-2 border-sky-200 dark:border-slate-700 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between"><h3 className="font-black text-base text-[#1A1405] dark:text-white">Correct Attendance Record</h3><button type="button" onClick={() => setEditing(null)} className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer"><X className="w-4 h-4" /></button></div>
            {error && <Notice tone="error">{error}</Notice>}
            <div className="rounded-2xl bg-sky-50 dark:bg-slate-950/50 border border-sky-100 dark:border-slate-700 p-3 text-xs">
              <div><strong>{editing.studentName}</strong> ({editing.student_id}) • Tutor {editing.tutorName} ({editing.tutor_id})</div>
              <div className="text-slate-600 dark:text-slate-300 mt-1">Date: {formatDateIN(editing.attendance_date)} • Marked {formatDateTimeIN(editing.created_at)}</div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className={lbl}>Status</label><select value={eStatus} onChange={(e) => setEStatus(e.target.value)} className={inp}><option value="PRESENT">PRESENT – Class completed</option><option value="CLASS_NOT_HELD">ABSENT – Student absent / class not held</option></select></div>
              <div><label className={lbl}>Time In</label><input value={eIn} onChange={(e) => setEIn(e.target.value)} placeholder="HH:MM" className={inp} /></div>
              <div><label className={lbl}>Time Out</label><input value={eOut} onChange={(e) => setEOut(e.target.value)} placeholder="HH:MM" className={inp} /></div>
              <div><label className={lbl}>Topic Covered</label><input value={eTopic} onChange={(e) => setETopic(e.target.value)} className={inp} maxLength={500} /></div>
              <div className="sm:col-span-2"><label className={lbl}>Correction Reason * (saved in audit history)</label><textarea value={eReason} onChange={(e) => setEReason(e.target.value)} rows={2} required className={`${inp} resize-y`} placeholder="Example: Tutor marked the wrong time. Verified with parent." /></div>
            </div>
            <Notice tone="info" className="!text-[11px]">If a monthly report exists for this month, the correction is also recorded in that report's history. Ask the tutor to resubmit the report if the printed sheet must match.</Notice>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditing(null)} className="px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer">Cancel</button><button type="submit" disabled={saving} className="px-5 py-2.5 rounded-2xl tw-goldbtn bg-[#F5B800] hover:bg-[#FFD24D] text-white text-xs font-black flex items-center gap-2 disabled:opacity-60 cursor-pointer">{saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Correction</button></div>
          </form>
        </div>
      )}
    </div>
  );
};

// ======================================================
// MONTHLY REPORTS ADMIN
// ======================================================

export const AdminReportsManager: React.FC<{ showToast: (m: string) => void }> = ({ showToast }) => {
  const now = currentIstPeriod();
  const [tutorId, setTutorId] = useState('');
  const [tutorName, setTutorName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [studentName, setStudentName] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [status, setStatus] = useState('');
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [detail, setDetail] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [photoModal, setPhotoModal] = useState<{ fileId: string; title: string; fileName?: string } | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  const years = [now.year - 2, now.year - 1, now.year, now.year + 1, now.year + 2];

  const load = async () => {
    setLoading(true); setError(null);
    try {
      const q = new URLSearchParams();
      if (tutorId.trim()) q.set('tutorId', tutorId.trim());
      if (tutorName.trim()) q.set('tutorName', tutorName.trim());
      if (studentId.trim()) q.set('studentId', studentId.trim());
      if (studentName.trim()) q.set('studentName', studentName.trim());
      if (month) q.set('month', month);
      if (year) q.set('year', year);
      if (status) q.set('status', status);
      const data = await portalFetch<any[]>(`/api/admin/monthly-reports?${q.toString()}`, { role: 'ADMIN' });
      setReports(Array.isArray(data) ? data : []);
    } catch (err: any) { setError(err?.message || 'Could not load monthly reports.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const openDetail = async (id: string) => {
    setDetail(null); setDetailError(null); setReason(''); setDetailLoading(true);
    try { setDetail(await portalFetch<any>(`/api/admin/monthly-reports/${id}`, { role: 'ADMIN' })); }
    catch (err: any) { setDetailError(err?.message || 'Could not open report.'); }
    finally { setDetailLoading(false); }
  };

  const doAction = async (nextStatus: string) => {
    if (!detail) return;
    if (['CORRECTION_REQUIRED', 'REJECTED'].includes(nextStatus) && reason.trim().length < 3) {
      setDetailError('A reason is required to request correction or reject a report.');
      return;
    }
    setActionBusy(true); setDetailError(null);
    try {
      const updated = await portalFetch<any>(`/api/admin/monthly-reports/${detail.id}/status`, { role: 'ADMIN', method: 'PATCH', body: { status: nextStatus, reason: reason.trim() } });
      setDetail(updated);
      setReason('');
      showToast(`Report ${detail.reportCode} set to ${statusLabel(nextStatus)}.`);
      await load();
    } catch (err: any) { setDetailError(err?.message || 'Could not update report status.'); }
    finally { setActionBusy(false); }
  };

  const downloadPdf = async () => {
    if (!detail) return;
    setPdfBusy(true);
    try { await downloadReportPdf('ADMIN', detail.id, `Monthly-Report-${detail.studentId}-${detail.monthName}-${detail.year}-${detail.reportCode}.pdf`); }
    catch (err: any) { setDetailError(err?.message || 'Could not download the PDF.'); }
    setPdfBusy(false);
  };

  return (
    <div className="space-y-5">
      <SectionHeader title="Monthly Attendance & Reports" subtitle="Filter every submitted monthly report by Tutor ID, Tutor Name, Student ID, Student Name, Month, Year and status. Open a report to compare digital entries with both uploaded photographs." icon={ClipboardList} actions={<button onClick={load} className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs font-bold text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-200 flex items-center gap-1.5 cursor-pointer"><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>} />
      {error && <Notice tone="error">{error}</Notice>}
      <div className="structural-card !transform-none p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
        <div><label className={lbl}>Tutor ID</label><input value={tutorId} onChange={(e) => setTutorId(e.target.value.toUpperCase())} placeholder="TW-0001" className={`${inp} font-mono`} /></div>
        <div><label className={lbl}>Tutor Name</label><input value={tutorName} onChange={(e) => setTutorName(e.target.value)} placeholder="Tutor name" className={inp} /></div>
        <div><label className={lbl}>Student ID / HW ID</label><input value={studentId} onChange={(e) => setStudentId(e.target.value.toUpperCase())} placeholder="HW01" className={`${inp} font-mono`} /></div>
        <div><label className={lbl}>Student Name</label><input value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="Student name" className={inp} /></div>
        <div><label className={lbl}>Month</label><select value={month} onChange={(e) => setMonth(e.target.value)} className={inp}><option value="">All Months</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></div>
        <div><label className={lbl}>Year</label><select value={year} onChange={(e) => setYear(e.target.value)} className={inp}><option value="">All Years</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select></div>
        <div><label className={lbl}>Submission Status</label><select value={status} onChange={(e) => setStatus(e.target.value)} className={inp}><option value="">All Statuses</option>{['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'CORRECTION_REQUIRED', 'REJECTED'].map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</select></div>
        <button onClick={load} className="py-2.5 px-4 rounded-2xl tw-goldbtn bg-[#F5B800] hover:bg-[#FFD24D] text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"><Filter className="w-4 h-4" /> Apply Filters</button>
      </div>
      {loading ? <LoadingBlock /> : reports.length === 0 ? <EmptyState icon={ClipboardList} title="No monthly reports match these filters" hint="Reports appear here after a tutor submits a monthly attendance sheet." /> : (
        <div className="space-y-3">
          {reports.map((r) => (
            <div key={r.id} className="structural-card !transform-none p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg tw-inkpill bg-[#0A0A0A] text-white">{r.tutorId}</span>
                  <span className="font-black text-base text-[#1A1405] dark:text-white">{r.tutorName}</span>
                  <span className="text-slate-400">→</span>
                  <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-sky-100 text-[#0A0A0A] dark:text-[#FFD24D] dark:bg-sky-950/70 dark:text-sky-300">{r.studentId}</span>
                  <span className="font-black text-[#1A1405] dark:text-white">{r.studentName}</span>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${reportStatusClass(r.status)}`}>{statusLabel(r.status)}</span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-1.5">{r.monthName} {r.year} • {r.totalClasses} classes • Fee {formatINR(r.totalFee)} ({formatINR(r.feeRate)}/class) • Revision {r.revision} • Report {r.reportCode}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Submitted {formatDateTimeIN(r.submittedAt)}{r.reviewedAt ? ` • Reviewed ${formatDateTimeIN(r.reviewedAt)}` : ''}{r.reviewReason ? ` • Reason: ${r.reviewReason}` : ''}</div>
              </div>
              <button onClick={() => openDetail(r.id)} className="shrink-0 px-4 py-2.5 rounded-2xl tw-inkpill bg-[#0A0A0A] hover:bg-[#1D1508] text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"><FileText className="w-4 h-4" /> Open Report</button>
            </div>
          ))}
        </div>
      )}

      {(detailLoading || detail || detailError) && (
        <div className="fixed inset-0 z-[60] bg-slate-950/75 p-2 sm:p-5 flex items-center justify-center" onClick={() => { setDetail(null); setDetailError(null); }}>
          <div className="w-full max-w-5xl max-h-[94vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl border-2 border-sky-200 dark:border-slate-700 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-gradient-to-r from-[#0A0A0A] to-[#1D1508] text-white">
              <div><div className="font-black text-base sm:text-lg">Monthly Report Review</div><div className="text-[11px] text-sky-100">{detail ? `${detail.reportCode} • ${detail.tutorId} → ${detail.studentId} • ${detail.monthName} ${detail.year}` : 'Loading report…'}</div></div>
              <div className="flex items-center gap-2">
                {detail && <button onClick={downloadPdf} disabled={pdfBusy} className="px-3 py-2 rounded-xl bg-white text-[#1A1405] hover:bg-sky-50 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60">{pdfBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />} Download PDF</button>}
                <button onClick={() => { setDetail(null); setDetailError(null); }} className="p-2 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"><X className="w-5 h-5" /></button>
              </div>
            </div>
            <div className="p-4 sm:p-6 space-y-5">
              {detailLoading && <LoadingBlock label="Loading report details…" />}
              {detailError && <Notice tone="error">{detailError}</Notice>}
              {detail && (
                <>
                  <div className="flex flex-wrap items-center gap-2"><span className={`px-3 py-1.5 rounded-full text-xs font-black border ${reportStatusClass(detail.status)}`}>{statusLabel(detail.status)}</span><span className="text-xs text-slate-600 dark:text-slate-300">Revision {detail.revision} • Submitted {formatDateTimeIN(detail.submissionTimestamp)}{detail.reviewedAt ? ` • Reviewed ${formatDateTimeIN(detail.reviewedAt)} by ${detail.reviewedBy || 'admin'}` : ''}</span></div>
                  {detail.reviewReason && <Notice tone="warning"><strong>Last review reason:</strong> {detail.reviewReason}</Notice>}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-sky-50/70 dark:bg-slate-950/50 border border-sky-100 dark:border-slate-700 p-4 text-xs space-y-1.5">
                      <div className="font-black text-sm text-[#1A1405] dark:text-white mb-1">A/B. Student &amp; Tutor Information</div>
                      <div><strong>Student:</strong> {detail.studentName} ({detail.studentId}) • {detail.classBoard}</div>
                      <div><strong>Subjects:</strong> {(detail.subjects || []).join(', ') || '—'} • <strong>Area:</strong> {detail.area || 'India'}</div>
                      <div><strong>Guardian:</strong> {detail.guardianName || '—'} • <strong>Phone:</strong> {detail.guardianMobile || '—'}</div>
                      <div><strong>Tutor:</strong> {detail.tutorName} ({detail.tutorId})</div>
                      <div><strong>Schedule:</strong> {detail.scheduledTiming || '—'}</div>
                    </div>
                    <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-800 p-4 text-xs space-y-1.5">
                      <div className="font-black text-sm text-emerald-900 dark:text-emerald-200 mb-1">C–F. Period, Attendance &amp; Fee</div>
                      <div><strong>Month / Year:</strong> {detail.monthName} {detail.year}</div>
                      <div><strong>Total classes completed:</strong> {detail.totalClasses} • <strong>Absences / rescheduled:</strong> {detail.absencesRescheduled}</div>
                      <div><strong>Fee rate:</strong> {formatINR(detail.feeRate)} per class • <strong>Total fee payable:</strong> <span className="font-black text-base">{formatINR(detail.totalFee)}</span></div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">Fee is calculated by the server from the admin-configured rate and completed classes in the database.</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className={`rounded-2xl border-2 p-4 ${detail.photos?.page1 ? 'border-sky-200 dark:border-sky-800' : 'border-dashed border-rose-300'}`}>
                      <div className="font-black text-sm text-[#1A1405] dark:text-white mb-2 flex items-center gap-1.5"><ImageIcon className="w-4 h-4 text-[#9A6B00]" /> I. Uploaded Page 1 – Attendance Sheet</div>
                      {detail.photos?.page1 ? (
                        <><button onClick={() => setPhotoModal({ fileId: detail.photos.page1.fileId, title: 'Home Tutor Attendance Sheet – Page 1', fileName: detail.photos.page1.originalName })} className="w-full text-left cursor-zoom-in"><ProtectedImage role="ADMIN" fileId={detail.photos.page1.fileId} alt="Attendance Sheet Page 1" /></button><button onClick={() => setPhotoModal({ fileId: detail.photos.page1.fileId, title: 'Home Tutor Attendance Sheet – Page 1', fileName: detail.photos.page1.originalName })} className="mt-2 w-full py-2.5 rounded-xl tw-inkpill bg-[#0A0A0A] hover:bg-[#1D1508] text-white text-xs font-black cursor-pointer">View Attendance Sheet – Page 1</button></>
                      ) : <div className="text-xs text-rose-600 font-bold">Missing Page 1 photograph</div>}
                    </div>
                    <div className={`rounded-2xl border-2 p-4 ${detail.photos?.page2 ? 'border-sky-200 dark:border-sky-800' : 'border-dashed border-rose-300'}`}>
                      <div className="font-black text-sm text-[#1A1405] dark:text-white mb-2 flex items-center gap-1.5"><ImageIcon className="w-4 h-4 text-[#9A6B00]" /> J. Uploaded Page 2 – Test &amp; Assessment Record</div>
                      {detail.photos?.page2 ? (
                        <><button onClick={() => setPhotoModal({ fileId: detail.photos.page2.fileId, title: 'Test & Regular Assessment Record – Page 2', fileName: detail.photos.page2.originalName })} className="w-full text-left cursor-zoom-in"><ProtectedImage role="ADMIN" fileId={detail.photos.page2.fileId} alt="Assessment Record Page 2" /></button><button onClick={() => setPhotoModal({ fileId: detail.photos.page2.fileId, title: 'Test & Regular Assessment Record – Page 2', fileName: detail.photos.page2.originalName })} className="mt-2 w-full py-2.5 rounded-xl tw-inkpill bg-[#0A0A0A] hover:bg-[#1D1508] text-white text-xs font-black cursor-pointer">View Test &amp; Assessment Record – Page 2</button></>
                      ) : <div className="text-xs text-rose-600 font-bold">Missing Page 2 photograph</div>}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-sky-100 dark:border-slate-700 overflow-hidden">
                    <div className="px-4 py-2.5 bg-sky-50 dark:bg-slate-800 font-black text-xs text-[#1A1405] dark:text-white">D. Digital Attendance Entries (compare with Page 1 photograph)</div>
                    <div className="overflow-x-auto"><table className="w-full text-left text-[11px] min-w-[720px]"><thead className="bg-white dark:bg-slate-950 text-[10px] uppercase text-slate-500"><tr><th className="px-2.5 py-2">S.No.</th><th className="px-2.5 py-2">Date</th><th className="px-2.5 py-2">Time In</th><th className="px-2.5 py-2">Time Out</th><th className="px-2.5 py-2">Topic Covered / Remarks</th><th className="px-2.5 py-2">Tutor Sign</th></tr></thead><tbody className="divide-y divide-sky-50 dark:divide-slate-800">{detail.rows.map((r: any) => <tr key={r.sNo}><td className="px-2.5 py-2 font-bold">{r.sNo}</td><td className="px-2.5 py-2 whitespace-nowrap">{formatDateIN(r.date)}</td><td className="px-2.5 py-2">{r.timeIn || '—'}</td><td className="px-2.5 py-2">{r.timeOut || '—'}</td><td className="px-2.5 py-2">{r.topic || '—'}</td><td className="px-2.5 py-2">{r.tutorSign || '—'}</td></tr>)}</tbody></table></div>
                  </div>

                  <div className="rounded-2xl border border-sky-100 dark:border-slate-700 overflow-hidden">
                    <div className="px-4 py-2.5 bg-sky-50 dark:bg-slate-800 font-black text-xs text-[#1A1405] dark:text-white">G. Test Marks &amp; Assessment (compare with Page 2 photograph)</div>
                    {detail.assessments.length === 0 ? <div className="p-4 text-xs text-slate-500">No test rows were entered.</div> : (
                      <div className="overflow-x-auto"><table className="w-full text-left text-[11px] min-w-[760px]"><thead className="bg-white dark:bg-slate-950 text-[10px] uppercase text-slate-500"><tr><th className="px-2.5 py-2">S.No.</th><th className="px-2.5 py-2">Date</th><th className="px-2.5 py-2">Subject</th><th className="px-2.5 py-2">Chapter / Topic</th><th className="px-2.5 py-2">Max</th><th className="px-2.5 py-2">Scored</th><th className="px-2.5 py-2">Grade / Remarks</th><th className="px-2.5 py-2">Parent Sign</th></tr></thead><tbody className="divide-y divide-sky-50 dark:divide-slate-800">{detail.assessments.map((a: any) => <tr key={a.sNo}><td className="px-2.5 py-2 font-bold">{a.sNo}</td><td className="px-2.5 py-2 whitespace-nowrap">{formatDateIN(a.date)}</td><td className="px-2.5 py-2 font-bold">{a.subject || '—'}</td><td className="px-2.5 py-2">{a.chapter || '—'}</td><td className="px-2.5 py-2">{a.maxMarks}</td><td className="px-2.5 py-2 font-black">{a.marksScored}</td><td className="px-2.5 py-2">{a.gradeRemarks || '—'}</td><td className="px-2.5 py-2">{a.parentSign || '—'}</td></tr>)}</tbody></table></div>
                    )}
                    <div className="px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/30 border-t border-emerald-100 dark:border-emerald-800 text-[11px] font-bold text-emerald-900 dark:text-emerald-200">Total Tests: {detail.page2.totalTests} • Total Marks: {detail.page2.totalMarks}/{detail.page2.totalMaxMarks} • Overall Percentage: {detail.page2.totalMaxMarks > 0 ? `${detail.page2.overallPercentage}%` : '—'} • Tutor-entered Grade/Remarks: {detail.page2.overallGrade || '—'}</div>
                  </div>

                  <div className="rounded-2xl border border-sky-100 dark:border-slate-700 overflow-hidden">
                    <div className="px-4 py-2.5 bg-sky-50 dark:bg-slate-800 font-black text-xs text-[#1A1405] dark:text-white">H. Student Progress Clarification &amp; Signatures</div>
                    <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {[
                        ['Syllabus Coverage & Conceptual Clarity', detail.page2.clarifications?.syllabusCoverage],
                        ['Homework, Practice & Class Focus', detail.page2.clarifications?.homeworkPractice],
                        ['Key Strengths & Weak Areas to Improve', detail.page2.clarifications?.strengthsWeaknesses],
                        ['Action Plan & Parent Feedback', detail.page2.clarifications?.actionPlan],
                      ].map(([label, val]) => <div key={label} className="rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-700 p-3"><div className="font-black text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-300 mb-1">{label}</div><div className="whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-300">{val || '—'}</div></div>)}
                      <div className="sm:col-span-2 text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-6 gap-y-1"><span><strong>Guardian sign-off:</strong> {detail.page1.guardianSignOff || '—'}</span><span><strong>Tutor signature:</strong> {detail.page2.tutorSignature || '—'}</span><span><strong>Parent / guardian sign:</strong> {detail.page2.parentSignature || '—'}</span></div>
                    </div>
                  </div>

                  <div className="rounded-2xl border-2 border-sky-200 dark:border-slate-700 p-4 space-y-3 bg-sky-50/50 dark:bg-slate-950/40">
                    <div className="font-black text-sm text-[#1A1405] dark:text-white">Admin Decision</div>
                    {(detail.status === 'APPROVED' || detail.status === 'REJECTED' || detail.status === 'CORRECTION_REQUIRED') && <Notice tone="info" className="!text-[11px]">This report is currently {statusLabel(detail.status)}. You can reopen it for correction if needed. A tutor can resubmit only when the status is CORRECTION_REQUIRED or REJECTED.</Notice>}
                    <div><label className={lbl}>Reason / Note (required for Request Correction and Reject)</label><textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={1000} placeholder="Example: Time Out is missing for 3 rows and Page 2 photo is blurry. Please correct and resubmit." className={`${inp} resize-y`} /></div>
                    <div className="flex flex-wrap gap-2">
                      {detail.status === 'SUBMITTED' && <button onClick={() => doAction('UNDER_REVIEW')} disabled={actionBusy} className="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black disabled:opacity-60 cursor-pointer">Mark Under Review</button>}
                      {['SUBMITTED', 'UNDER_REVIEW'].includes(detail.status) && <button onClick={() => doAction('APPROVED')} disabled={actionBusy} className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"><CheckCircle2 className="w-4 h-4" /> Approve Report</button>}
                      <button onClick={() => doAction('CORRECTION_REQUIRED')} disabled={actionBusy} className="px-4 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"><AlertTriangle className="w-4 h-4" /> Request Correction / Reopen</button>
                      {['SUBMITTED', 'UNDER_REVIEW'].includes(detail.status) && <button onClick={() => doAction('REJECTED')} disabled={actionBusy} className="px-4 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black disabled:opacity-60 cursor-pointer">Reject Report</button>}
                      {actionBusy && <span className="text-xs text-slate-500 flex items-center gap-1.5"><Loader2 className="w-4 h-4 animate-spin" /> Saving…</span>}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Every action is recorded in monthly report history and the audit log. Only APPROVED reports are final and visible to the student.</div>
                  </div>

                  {detail.history?.length > 0 && (
                    <div className="rounded-2xl border border-sky-100 dark:border-slate-700 p-4">
                      <div className="font-black text-xs text-[#1A1405] dark:text-white mb-2">Report History</div>
                      <div className="space-y-1.5">{detail.history.map((h: any) => <div key={h.id} className="text-[11px] text-slate-600 dark:text-slate-300"><strong>{h.action}</strong> • {formatDateTimeIN(h.createdAt)} • {h.actorRole}{h.actorId ? ` (${h.actorId})` : ''}{h.reason ? ` • ${h.reason}` : ''}</div>)}</div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <PhotoViewerModal open={!!photoModal} onClose={() => setPhotoModal(null)} role="ADMIN" fileId={photoModal?.fileId || null} title={photoModal?.title || ''} fileName={photoModal?.fileName} onDownload={photoModal ? async () => {
        try { await downloadProtectedFile('ADMIN', photoModal.fileId, photoModal.fileName || 'report-page.jpg'); } catch (err: any) { showToast(err?.message || 'Could not download the photo.'); }
      } : undefined} />
    </div>
  );
};
