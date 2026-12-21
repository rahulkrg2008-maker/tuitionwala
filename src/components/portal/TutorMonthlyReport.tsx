import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays, FileText, Upload, Camera, Image as ImageIcon, CheckCircle2, Loader2, AlertCircle,
  Download, ClipboardCheck, RefreshCw, Save, Lock, X, Plus,
} from 'lucide-react';
import { portalFetch, uploadPortalFile, downloadReportPdf } from '../../services/portalApi';
import { MONTHS, currentIstPeriod, formatINR, statusLabel, reportStatusClass } from '../../services/portalApi';
import { SectionHeader, Notice, LoadingBlock, useProtectedImage } from './shared';

interface Props {
  showToast: (msg: string) => void;
  students: any[];
}

const inp = 'w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-sky-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#F5B800] focus:ring-2 focus:ring-sky-100 dark:focus:ring-sky-900 disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-500';
const cellInp = 'w-full px-1.5 py-1 rounded-md bg-white dark:bg-slate-950 border border-sky-100 dark:border-slate-700 text-[11px] sm:text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#F5B800] disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-500';

function blankAssessments() {
  return Array.from({ length: 7 }, (_, i) => ({ sNo: i + 1, date: '', subject: '', chapter: '', maxMarks: '', marksScored: '', gradeRemarks: '', parentSign: '' }));
}

function RemotePhotoPreview({ fileId }: { fileId: string }) {
  const { url, failed, loading } = useProtectedImage('TUTOR', fileId);
  if (loading) return <div className="h-44 flex items-center justify-center text-xs text-slate-500 gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading photo…</div>;
  if (failed || !url) return <div className="h-44 flex items-center justify-center text-xs text-rose-600">Could not load this photo.</div>;
  return <img src={url} alt="Uploaded monthly report page" className="w-full max-h-64 object-contain rounded-xl bg-slate-50 dark:bg-slate-950 border border-sky-100 dark:border-slate-700" />;
}

export const TutorMonthlyReport: React.FC<Props> = ({ showToast, students }) => {
  const now = currentIstPeriod();
  const [month, setMonth] = useState(now.month);
  const [year, setYear] = useState(now.year);
  const [studentId, setStudentId] = useState('');
  const [context, setContext] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);

  const [rows, setRows] = useState<any[]>([]);
  const [assessments, setAssessments] = useState<any[]>(blankAssessments());
  const [guardianSign, setGuardianSign] = useState('');
  const [tutorSign, setTutorSign] = useState('');
  const [overallGrade, setOverallGrade] = useState('');
  const [parentSign, setParentSign] = useState('');
  const [clarifications, setClarifications] = useState({ syllabusCoverage: '', homeworkPractice: '', strengthsWeaknesses: '', actionPlan: '' });
  const [photo1, setPhoto1] = useState<{ fileId: string; previewUrl?: string; name: string } | null>(null);
  const [photo2, setPhoto2] = useState<{ fileId: string; previewUrl?: string; name: string } | null>(null);
  const [uploading, setUploading] = useState<1 | 2 | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const years = [now.year - 1, now.year, now.year + 1, now.year + 2];

  useEffect(() => {
    if (!studentId && students.length > 0) setStudentId(students[0].id);
  }, [students, studentId]);

  useEffect(() => { if (studentId) loadContext(); }, [studentId, month, year]);

  const loadContext = async (silent = false) => {
    if (!studentId) return;
    if (!silent) { setLoading(true); setError(null); }
    setSuccess(null);
    try {
      const data = await portalFetch<any>(`/api/tutor/monthly-reports/context?studentId=${encodeURIComponent(studentId)}&month=${month}&year=${year}`, { role: 'TUTOR' });
      applyContext(data);
    } catch (err: any) {
      setError(err?.message || 'Could not load the monthly report form.');
      setContext(null);
    } finally {
      setLoading(false);
    }
  };

  const applyContext = (data: any) => {
    setContext(data);
    setRows(Array.isArray(data.rows) ? data.rows.map((r: any, i: number) => ({ ...r, sNo: i + 1 })) : []);
    const a = Array.isArray(data.assessments) && data.assessments.length > 0 ? data.assessments.map((r: any, i: number) => ({ ...r, sNo: i + 1 })) : blankAssessments();
    while (a.length < 7) a.push({ sNo: a.length + 1, date: '', subject: '', chapter: '', maxMarks: '', marksScored: '', gradeRemarks: '', parentSign: '' });
    setAssessments(a.slice(0, 7));
    setGuardianSign(data.page1?.guardianSignOff || '');
    setTutorSign(data.page2?.tutorSignature || data.page1?.tutorSignature || '');
    setOverallGrade(data.page2?.overallGrade || '');
    setParentSign(data.page2?.parentSignature || '');
    setClarifications({ syllabusCoverage: '', homeworkPractice: '', strengthsWeaknesses: '', actionPlan: '', ...(data.page2?.clarifications || {}) });
    const p = data.report?.photos || {};
    setPhoto1(p.page1 ? { fileId: p.page1.fileId, name: p.page1.originalName || 'Page 1 photograph' } : null);
    setPhoto2(p.page2 ? { fileId: p.page2.fileId, name: p.page2.originalName || 'Page 2 photograph' } : null);
    setPhotoError(null);
  };

  const canEdit = !!context?.editable;
  const report = context?.report || null;

  const totalClasses = Number(context?.totalClasses || 0);
  const feeRate = Number(context?.feeRate || 0);
  const totalFee = Math.round(totalClasses * feeRate * 100) / 100;
  const totals = useMemo(() => {
    let max = 0; let scored = 0; let count = 0;
    for (const a of assessments) {
      const hasAny = [a.date, a.subject, a.chapter, a.maxMarks, a.marksScored, a.gradeRemarks, a.parentSign].some((v) => String(v ?? '').trim() !== '');
      if (!hasAny) continue;
      count += 1;
      max += Number(a.maxMarks) || 0;
      scored += Number(a.marksScored) || 0;
    }
    return { count, max: Math.round(max * 100) / 100, scored: Math.round(scored * 100) / 100, percentage: max > 0 ? Math.round((scored / max) * 10000) / 100 : 0 };
  }, [assessments]);

  const updateRow = (i: number, key: string, value: string) => setRows((prev) => prev.map((r, idx) => idx === i ? { ...r, [key]: value } : r));
  const updateAssessment = (i: number, key: string, value: string) => setAssessments((prev) => prev.map((r, idx) => idx === i ? { ...r, [key]: value } : r));

  const handlePhoto = async (page: 1 | 2, file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);
    setUploading(page);
    try {
      const purpose = page === 1 ? 'report_page_1' : 'report_page_2';
      const uploaded = await uploadPortalFile('TUTOR', purpose, file);
      const value = { fileId: uploaded.id, previewUrl: uploaded.previewUrl, name: uploaded.original_name || file.name };
      if (page === 1) setPhoto1(value); else setPhoto2(value);
      showToast(`Page ${page} photograph uploaded. It is stored privately.`);
    } catch (err: any) {
      setPhotoError(err?.message || `Could not upload Page ${page} photograph.`);
    } finally {
      setUploading(null);
    }
  };

  const handleSubmit = async () => {
    setError(null);
    setSuccess(null);
    if (!context || !canEdit) return;
    if (!(feeRate > 0)) { setError('Fee rate is not configured by the admin for this student. Contact the admin before submitting.'); return; }
    if (!photo1 || !photo2) { setError('Both page photographs are mandatory. Upload Page 1 Attendance Sheet and Page 2 Test & Assessment Record.'); return; }
    if (rows.length === 0) { setError('Attendance rows are missing. Refresh the form.'); return; }
    for (let i = 0; i < assessments.length; i++) {
      const a = assessments[i];
      const hasAny = [a.date, a.subject, a.chapter, a.maxMarks, a.marksScored, a.gradeRemarks, a.parentSign].some((v) => String(v ?? '').trim() !== '');
      if (!hasAny) continue;
      if (!a.subject?.trim()) { setError(`Test row ${i + 1}: subject is required.`); return; }
      if (!(Number(a.maxMarks) > 0)) { setError(`Test row ${i + 1}: maximum marks must be greater than 0.`); return; }
      if (Number(a.marksScored) < 0 || Number(a.marksScored) > Number(a.maxMarks)) { setError(`Test row ${i + 1}: marks scored must be between 0 and maximum marks.`); return; }
    }
    setSubmitting(true);
    try {
      const payload = {
        studentId, month, year,
        rows: rows.map((r) => ({ date: r.date, timeIn: r.timeIn || '', timeOut: r.timeOut || '', topic: r.topic || '', tutorSign: r.tutorSign || '' })),
        assessments: assessments.map((a, i) => ({ ...a, sNo: i + 1 })),
        page1: { guardianSignOff: guardianSign, tutorSignature: tutorSign, absencesRescheduled: context.notHeldCount || 0 },
        page2: {
          tutorSignature: tutorSign, parentSignature: parentSign, overallGrade,
          clarifications,
        },
        photoIds: { page1: photo1.fileId, page2: photo2.fileId },
      };
      await portalFetch<any>('/api/tutor/monthly-reports', { role: 'TUTOR', method: 'POST', body: payload });
      setSuccess('Monthly report submitted successfully. The admin can now review it. You can resubmit only if the admin requests a correction.');
      showToast('Monthly report submitted.');
      await loadContext(true);
    } catch (err: any) {
      setError(err?.message || 'Could not submit the monthly report.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!report) return;
    try {
      await downloadReportPdf('TUTOR', report.id, `Monthly-Report-${studentId}-${MONTHS[month - 1]}-${year}.pdf`);
    } catch (err: any) {
      setError(err?.message || 'Could not download the PDF.');
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Monthly Attendance Report"
        subtitle="Select month, year and the correct HW Student ID. Attendance auto-fills from daily records. Both page photographs are mandatory."
        icon={CalendarDays}
        actions={<button type="button" onClick={() => loadContext()} disabled={loading || !studentId} className="px-3.5 py-2 rounded-2xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs font-bold text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"><RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Reload Form</button>}
      />

      <div className="structural-card !transform-none p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-black text-slate-700 dark:text-slate-200 mb-1.5">Select Student (HW Tuition ID)</label>
          <select value={studentId} onChange={(e) => setStudentId(e.target.value)} className={inp} disabled={students.length === 0}>
            {students.length === 0 && <option value="">No students assigned</option>}
            {students.map((s) => <option key={s.id} value={s.id}>{s.reqCode} – {s.studentName}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-black text-slate-700 dark:text-slate-200 mb-1.5">Select Month</label>
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className={inp}>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-black text-slate-700 dark:text-slate-200 mb-1.5">Select Year</label>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className={inp}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      {success && <Notice tone="success">{success}</Notice>}

      {!studentId ? (
        <Notice tone="info">No students are assigned to you yet. Contact the admin to assign students before filling a monthly report.</Notice>
      ) : loading && !context ? (
        <LoadingBlock label="Loading auto-filled attendance…" />
      ) : context ? (
        <>
          {/* Context bar */}
          <div className="structural-card !transform-none p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-black text-xs px-2.5 py-1 rounded-lg bg-sky-100 text-[#0A0A0A] dark:text-[#FFD24D] dark:bg-sky-950/70 dark:text-sky-300">{context.student.reqCode}</span>
              <span className="font-black text-[#1A1405] dark:text-white">{context.student.studentName}</span>
              <span className="text-xs text-slate-600 dark:text-slate-300">{context.monthName} {context.year}</span>
              <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${reportStatusClass(report?.status || 'NOT_SUBMITTED')}`}>{statusLabel(report?.status || 'NOT_SUBMITTED')}</span>
              {report && <span className="text-[11px] text-slate-500 dark:text-slate-400">Revision {report.revision} • {report.reportCode}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 rounded-xl">{totalClasses} completed classes</span>
              <span className="text-xs font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3 py-1.5 rounded-xl">{context.notHeldCount} absent</span>
              {report && (
                <button type="button" onClick={handleDownloadPdf} className="px-3.5 py-2 rounded-2xl tw-goldbtn bg-[#F5B800] hover:bg-[#FFD24D] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"><Download className="w-3.5 h-3.5" /> Download PDF</button>
              )}
            </div>
          </div>

          {!feeRate && (
            <Notice tone="warning"><strong>Fee rate is not set.</strong> The admin must set the agreed Fee Rate (₹) for {context.student.reqCode} before you can submit this report. You can still complete the form.</Notice>
          )}
          {report?.status === 'CORRECTION_REQUIRED' && (
            <Notice tone="warning"><strong>Correction requested by admin:</strong> {report.reviewReason || 'Open the report, make the requested corrections, replace the photographs if needed, and resubmit.'}</Notice>
          )}
          {report?.status === 'REJECTED' && (
            <Notice tone="error"><strong>Report rejected by admin:</strong> {report.reviewReason || 'Correct the report and resubmit.'}</Notice>
          )}
          {report && !canEdit && (
            <Notice tone="info"><Lock className="inline w-3.5 h-3.5 mr-1" /><strong>This report is {statusLabel(report.status)}.</strong> It is read-only. Resubmission is allowed only when the admin requests a correction or reopens the report.</Notice>
          )}

          {/* PAGE 1 */}
          <div className="structural-card !transform-none p-4 sm:p-6 space-y-4">
            <div className="text-center border-b-2 border-sky-200 dark:border-slate-700 pb-3">
              <div className="text-[11px] font-black uppercase tracking-widest text-[#9A6B00]">Tuition Wallah</div>
              <div className="text-[11px] italic text-slate-500 dark:text-slate-400">The Right Teacher, At Your Doorstep.</div>
              <h3 className="text-lg sm:text-2xl font-black text-[#1A1405] dark:text-white mt-1">HOME TUTOR ATTENDANCE SHEET</h3>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Page 1 • {context.monthName} {context.year}</div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {[
                ['Tutor Name', `${context.tutor.fullName} (${context.tutor.id})`],
                ['Month / Year', `${context.monthName} ${context.year}`],
                ['Student Name', `${context.student.studentName} (${context.student.reqCode})`],
                ['Class / Board', context.student.classBoard || '—'],
                ['Subject(s)', (context.student.subjects || []).join(', ') || '—'],
                ['Scheduled Timing', context.page1.scheduledTiming || '—'],
                ['Parent Phone', context.page1.parentPhone || '—'],
                ['Fee Rate (₹) – set by admin', feeRate ? formatINR(feeRate) : 'Not set'],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-sky-50/70 dark:bg-slate-950/60 border border-sky-100 dark:border-slate-700 p-2.5">
                  <div className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400">{label}</div>
                  <div className="font-bold text-slate-800 dark:text-slate-100 mt-0.5 break-words">{value}</div>
                </div>
              ))}
            </div>

            <Notice tone="info" className="!text-[11px]">
              <strong>Auto-filled from daily attendance:</strong> dates and total classes come from the attendance database. Time In is pre-filled from your one-tap check-in time. You can add Time Out, Topic Covered / Remarks and signatures. The agreed fee rate cannot be changed here.
              {context.presentCount > 20 && <> This month has {context.presentCount} completed classes. The sheet holds the first 20 rows, as in the printed form; fees are calculated on all {context.presentCount} completed classes.</>}
            </Notice>

            <div className="overflow-x-auto rounded-2xl border border-sky-200 dark:border-slate-700">
              <table className="w-full min-w-[760px] text-left border-collapse">
                <thead>
                  <tr className="tw-inkpill bg-[#0A0A0A] text-white text-[11px]">
                    <th className="px-2 py-2.5 border border-sky-800 w-12">S.No.</th>
                    <th className="px-2 py-2.5 border border-sky-800 w-28">Date</th>
                    <th className="px-2 py-2.5 border border-sky-800 w-24">Time In</th>
                    <th className="px-2 py-2.5 border border-sky-800 w-24">Time Out</th>
                    <th className="px-2 py-2.5 border border-sky-800">Topic Covered / Remarks</th>
                    <th className="px-2 py-2.5 border border-sky-800 w-32">Tutor Sign</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 20 }).map((_, i) => {
                    const r = rows[i];
                    return (
                      <tr key={i} className={i % 2 ? 'bg-sky-50/50 dark:bg-slate-950/40' : 'bg-white dark:bg-slate-900/40'}>
                        <td className="px-2 py-1.5 border border-sky-100 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300">{i + 1}</td>
                        <td className="px-2 py-1.5 border border-sky-100 dark:border-slate-700 text-xs font-semibold whitespace-nowrap">{r ? new Date(`${r.date}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</td>
                        <td className="px-1.5 py-1.5 border border-sky-100 dark:border-slate-700">{r ? <input value={r.timeIn || ''} onChange={(e) => updateRow(i, 'timeIn', e.target.value)} disabled={!canEdit} placeholder="HH:MM" className={cellInp} /> : <span className="text-xs text-slate-400">—</span>}</td>
                        <td className="px-1.5 py-1.5 border border-sky-100 dark:border-slate-700">{r ? <input value={r.timeOut || ''} onChange={(e) => updateRow(i, 'timeOut', e.target.value)} disabled={!canEdit} placeholder="HH:MM" className={cellInp} /> : <span className="text-xs text-slate-400">—</span>}</td>
                        <td className="px-1.5 py-1.5 border border-sky-100 dark:border-slate-700">{r ? <input value={r.topic || ''} onChange={(e) => updateRow(i, 'topic', e.target.value)} disabled={!canEdit} placeholder="Topic covered / remarks" className={cellInp} /> : <span className="text-xs text-slate-400">—</span>}</td>
                        <td className="px-1.5 py-1.5 border border-sky-100 dark:border-slate-700">{r ? <input value={r.tutorSign || ''} onChange={(e) => updateRow(i, 'tutorSign', e.target.value)} disabled={!canEdit} placeholder="Sign / initials" className={cellInp} /> : <span className="text-xs text-slate-400">—</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3"><div className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-300">Total Classes Completed</div><div className="text-xl font-black text-emerald-900 dark:text-emerald-200">{totalClasses}</div></div>
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3"><div className="text-[10px] font-black uppercase text-amber-800 dark:text-amber-300">Absences / Rescheduled</div><div className="text-xl font-black text-amber-900 dark:text-amber-200">{context.notHeldCount}</div></div>
              <div className="rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 p-3"><div className="text-[10px] font-black uppercase text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-300">Total Fee Payable (₹)</div><div className="text-xl font-black text-[#1A1405] dark:text-white">{formatINR(totalFee)}</div><div className="text-[10px] text-slate-500 dark:text-slate-400">{totalClasses} × {formatINR(feeRate)}</div></div>
              <div className="rounded-xl bg-white dark:bg-slate-950 border border-sky-200 dark:border-slate-700 p-3"><label className="text-[10px] font-black uppercase text-slate-600 dark:text-slate-300">Guardian Sign-off</label><input value={guardianSign} onChange={(e) => setGuardianSign(e.target.value)} disabled={!canEdit} maxLength={100} placeholder="Name / sign" className={`${cellInp} mt-1.5`} /></div>
            </div>
          </div>

          {/* PAGE 2 */}
          <div className="structural-card !transform-none p-4 sm:p-6 space-y-4">
            <div className="text-center border-b-2 border-sky-200 dark:border-slate-700 pb-3">
              <div className="text-[11px] font-black uppercase tracking-widest text-[#9A6B00]">Tuition Wallah</div>
              <div className="text-[11px] italic text-slate-500 dark:text-slate-400">The Right Teacher, At Your Doorstep.</div>
              <h3 className="text-lg sm:text-2xl font-black text-[#1A1405] dark:text-white mt-1">TEST &amp; REGULAR ASSESSMENT RECORD</h3>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Page 2 • {context.monthName} {context.year}</div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {[
                ['Student Name', `${context.student.studentName} (${context.student.reqCode})`],
                ['Class / Board', context.student.classBoard || '—'],
                ['Tutor Name', context.tutor.fullName],
                ['Month / Term', `${context.monthName} ${context.year}`],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-sky-50/70 dark:bg-slate-950/60 border border-sky-100 dark:border-slate-700 p-2.5">
                  <div className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400">{label}</div>
                  <div className="font-bold text-slate-800 dark:text-slate-100 mt-0.5">{value}</div>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto rounded-2xl border border-sky-200 dark:border-slate-700">
              <table className="w-full min-w-[840px] text-left border-collapse">
                <thead>
                  <tr className="tw-inkpill bg-[#0A0A0A] text-white text-[11px]">
                    <th className="px-2 py-2.5 border border-sky-800 w-12">S.No.</th>
                    <th className="px-2 py-2.5 border border-sky-800 w-32">Date</th>
                    <th className="px-2 py-2.5 border border-sky-800 w-28">Subject</th>
                    <th className="px-2 py-2.5 border border-sky-800">Chapter / Test Topic</th>
                    <th className="px-2 py-2.5 border border-sky-800 w-20">Max Marks</th>
                    <th className="px-2 py-2.5 border border-sky-800 w-24">Marks Scored</th>
                    <th className="px-2 py-2.5 border border-sky-800 w-36">Grade / Remarks</th>
                    <th className="px-2 py-2.5 border border-sky-800 w-28">Parent Sign</th>
                  </tr>
                </thead>
                <tbody>
                  {assessments.map((a, i) => (
                    <tr key={i} className={i % 2 ? 'bg-sky-50/50 dark:bg-slate-950/40' : 'bg-white dark:bg-slate-900/40'}>
                      <td className="px-2 py-1.5 border border-sky-100 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300">{i + 1}</td>
                      <td className="px-1.5 py-1.5 border border-sky-100 dark:border-slate-700"><input type="date" value={a.date || ''} onChange={(e) => updateAssessment(i, 'date', e.target.value)} disabled={!canEdit} className={cellInp} /></td>
                      <td className="px-1.5 py-1.5 border border-sky-100 dark:border-slate-700"><input value={a.subject || ''} onChange={(e) => updateAssessment(i, 'subject', e.target.value)} disabled={!canEdit} placeholder="Subject" className={cellInp} /></td>
                      <td className="px-1.5 py-1.5 border border-sky-100 dark:border-slate-700"><input value={a.chapter || ''} onChange={(e) => updateAssessment(i, 'chapter', e.target.value)} disabled={!canEdit} placeholder="Chapter / test topic" className={cellInp} /></td>
                      <td className="px-1.5 py-1.5 border border-sky-100 dark:border-slate-700"><input type="number" min="0" step="0.5" value={a.maxMarks ?? ''} onChange={(e) => updateAssessment(i, 'maxMarks', e.target.value)} disabled={!canEdit} placeholder="Max" className={cellInp} /></td>
                      <td className="px-1.5 py-1.5 border border-sky-100 dark:border-slate-700"><input type="number" min="0" step="0.5" value={a.marksScored ?? ''} onChange={(e) => updateAssessment(i, 'marksScored', e.target.value)} disabled={!canEdit} placeholder="Scored" className={cellInp} /></td>
                      <td className="px-1.5 py-1.5 border border-sky-100 dark:border-slate-700"><input value={a.gradeRemarks || ''} onChange={(e) => updateAssessment(i, 'gradeRemarks', e.target.value)} disabled={!canEdit} placeholder="Grade / remarks" className={cellInp} /></td>
                      <td className="px-1.5 py-1.5 border border-sky-100 dark:border-slate-700"><input value={a.parentSign || ''} onChange={(e) => updateAssessment(i, 'parentSign', e.target.value)} disabled={!canEdit} placeholder="Sign" className={cellInp} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-2xl border-2 border-sky-100 dark:border-slate-700 overflow-hidden">
              <div className="bg-sky-100 dark:bg-slate-800 px-3.5 py-2 text-xs font-black text-[#1A1405] dark:text-sky-200">Detailed Student Progress &amp; Performance Clarification</div>
              <div className="p-3.5 grid grid-cols-1 lg:grid-cols-2 gap-3">
                {([
                  ['syllabusCoverage', 'Syllabus Coverage & Conceptual Clarity'],
                  ['homeworkPractice', 'Homework, Practice & Class Focus'],
                  ['strengthsWeaknesses', 'Key Strengths & Weak Areas to Improve'],
                  ['actionPlan', 'Action Plan & Parent Feedback'],
                ] as const).map(([key, label]) => (
                  <div key={key}>
                    <label className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1">{label}</label>
                    <textarea rows={3} value={clarifications[key]} onChange={(e) => setClarifications((p) => ({ ...p, [key]: e.target.value }))} disabled={!canEdit} maxLength={2000} placeholder={`Write ${label.toLowerCase()}…`} className={`${inp} resize-y`} />
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 p-3"><div className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400">Total Tests Conducted</div><div className="text-xl font-black text-[#1A1405] dark:text-white">{totals.count}</div></div>
              <div className="rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 p-3"><div className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400">Total Marks</div><div className="text-xl font-black text-[#1A1405] dark:text-white">{totals.scored} / {totals.max}</div></div>
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3"><div className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-300">Overall Percentage</div><div className="text-xl font-black text-emerald-900 dark:text-emerald-200">{totals.max > 0 ? `${totals.percentage}%` : '—'}</div><div className="text-[10px] text-slate-500 dark:text-slate-400">Calculated automatically. No grade is invented.</div></div>
              <div className="rounded-xl bg-white dark:bg-slate-950 border border-sky-200 dark:border-slate-700 p-3"><label className="text-[10px] font-black uppercase text-slate-600 dark:text-slate-300">Overall Grade / Remarks (optional)</label><input value={overallGrade} onChange={(e) => setOverallGrade(e.target.value)} disabled={!canEdit} maxLength={120} placeholder="Example: A2 – Excellent" className={`${cellInp} mt-1.5`} /></div>
              <div className="rounded-xl bg-white dark:bg-slate-950 border border-sky-200 dark:border-slate-700 p-3"><label className="text-[10px] font-black uppercase text-slate-600 dark:text-slate-300">Tutor Signature</label><input value={tutorSign} onChange={(e) => setTutorSign(e.target.value)} disabled={!canEdit} maxLength={100} placeholder="Tutor name / sign" className={`${cellInp} mt-1.5`} /></div>
              <div className="rounded-xl bg-white dark:bg-slate-950 border border-sky-200 dark:border-slate-700 p-3"><label className="text-[10px] font-black uppercase text-slate-600 dark:text-slate-300">Parent / Guardian Sign</label><input value={parentSign} onChange={(e) => setParentSign(e.target.value)} disabled={!canEdit} maxLength={100} placeholder="Parent name / sign" className={`${cellInp} mt-1.5`} /></div>
              <div className="rounded-xl bg-white dark:bg-slate-950 border border-sky-200 dark:border-slate-700 p-3 col-span-2 text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-2"><ClipboardCheck className="w-4 h-4 text-[#9A6B00] shrink-0" /> Tutor Signature on both pages uses the same value. Complete all fields before uploading photographs.</div>
            </div>
          </div>

          {/* MANDATORY PHOTOGRAPHS */}
          <div className="structural-card !transform-none p-4 sm:p-6 space-y-4">
            <div>
              <h3 className="text-lg font-black text-[#1A1405] dark:text-white flex items-center gap-2"><Camera className="w-5 h-5 text-[#9A6B00]" /> Two-Page Photo Upload (Mandatory)</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">Upload clear photographs of BOTH filled pages. JPG, PNG or WEBP. Photos are stored in private storage and are visible only to you, the admin, and (after approval) the student.</p>
            </div>
            {photoError && <Notice tone="error">{photoError}</Notice>}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {([
                [1, 'PHOTO 1: Home Tutor Attendance Sheet – Page 1', photo1, setPhoto1] as const,
                [2, 'PHOTO 2: Test & Regular Assessment Record – Page 2', photo2, setPhoto2] as const,
              ]).map(([page, title, photo, setPhoto]) => {
                const inputId = `report-photo-${page}`;
                const cameraId = `report-photo-camera-${page}`;
                return (
                  <div key={page} className={`rounded-2xl border-2 p-3.5 ${photo ? 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-700 dark:bg-emerald-950/20' : 'border-dashed border-sky-300 dark:border-slate-600 bg-sky-50/40 dark:bg-slate-950/30'}`}>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="text-xs font-black text-[#1A1405] dark:text-white">{title}</div>
                      {photo && <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-600 text-white flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Ready</span>}
                    </div>
                    {photo ? (
                      photo.previewUrl ? <img src={photo.previewUrl} alt={title} className="w-full max-h-64 object-contain rounded-xl bg-white border border-sky-100 dark:border-slate-700" /> : <RemotePhotoPreview fileId={photo.fileId} />
                    ) : (
                      <div className="h-44 rounded-xl flex flex-col items-center justify-center text-slate-400 text-xs gap-2 bg-white/70 dark:bg-slate-900/50 border border-sky-100 dark:border-slate-700"><ImageIcon className="w-8 h-8" /><span>No photograph uploaded yet</span></div>
                    )}
                    {photo && <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-2 truncate">File: {photo.name}</div>}
                    {canEdit && (
                      <div className="flex flex-wrap gap-2 mt-3">
                        <label htmlFor={cameraId} className={`px-3.5 py-2.5 rounded-2xl tw-inkpill bg-[#0A0A0A] hover:bg-[#1D1508] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer ${uploading ? 'opacity-60 pointer-events-none' : ''}`}>
                          {uploading === page ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />} {photo ? 'Retake Photo' : 'Take Photo'}
                        </label>
                        <label htmlFor={inputId} className={`px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border-2 border-sky-200 dark:border-slate-600 text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-200 text-xs font-black flex items-center gap-1.5 cursor-pointer ${uploading ? 'opacity-60 pointer-events-none' : ''}`}>
                          {uploading === page ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />} {photo ? 'Replace from Gallery' : 'Choose from Gallery'}
                        </label>
                        <input id={cameraId} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" onChange={(e) => { handlePhoto(page, e.target.files?.[0]); e.target.value = ''; }} disabled={!canEdit || uploading !== null} />
                        <input id={inputId} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { handlePhoto(page, e.target.files?.[0]); e.target.value = ''; }} disabled={!canEdit || uploading !== null} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <Notice tone="info" className="!text-[11px]">Images are optimized in your browser before upload. The original photos stay separate from the generated PDF and both remain available to the admin.</Notice>
          </div>

          {canEdit && (
            <div className="structural-card !transform-none p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <strong className="text-[#1A1405] dark:text-white">Before you submit:</strong> check the student ID ({context.student.reqCode}), month ({context.monthName} {context.year}), attendance rows, test marks and both photographs. After submission the report becomes read-only until the admin requests a correction.
              </div>
              <button type="button" onClick={handleSubmit} disabled={submitting || uploading !== null || !photo1 || !photo2 || !(feeRate > 0)} className="w-full sm:w-auto shrink-0 min-h-[52px] px-6 rounded-2xl bg-gradient-to-r from-[#9A6B00] to-[#9A6B00] hover:brightness-105 text-white font-black text-sm shadow-lg shadow-sky-600/25 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">
                {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                <span>{report ? 'Resubmit Corrected Monthly Report' : 'Submit Monthly Report'}</span>
              </button>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
};
