import React, { useEffect, useState } from 'react';
import {
  BookOpenCheck, ClipboardList, Award, Plus, Loader2, Upload, X, CheckCircle2, AlertCircle,
  Trash2, Send, MessageSquare, Paperclip, Clock, Eye, MessageCircle,
} from 'lucide-react';
import { portalFetch, uploadPortalFile, formatDateIN, formatDateTimeIN, statusLabel } from '../../services/portalApi';
import { getWhatsAppLink } from '../../services/storageService';
import { SectionHeader, Notice, LoadingBlock, EmptyState, DownloadFileButton } from './shared';

type Mode = 'homework' | 'assignments' | 'tests';

interface Props {
  mode: Mode;
  students: any[];
  showToast: (msg: string) => void;
}

const inp = 'w-full px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-950 border-2 border-sky-100 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#F5B800]';
const labelCls = 'block text-xs font-black text-slate-700 dark:text-slate-200 mb-1';


function parentMessage(mode: Mode, item: any): string {
  const parent = item.guardianName ? `Dear ${item.guardianName}` : 'Dear Parent';
  const student = item.studentName || 'your child';
  if (mode === 'tests') {
    const pct = item.percentage == null ? '' : ` (${item.percentage}%)`;
    const lines = [
      `${parent},`,
      `Test result of ${student} – Tuition Wallah`,
      `Test: ${item.title}${item.subject ? ` (${item.subject})` : ''}`,
      item.testDate ? `Date: ${formatDateIN(item.testDate)}` : '',
      `Marks: ${item.marksObtained} / ${item.maxMarks}${pct}`,
      item.gradeRemarks ? `Grade/Remarks: ${item.gradeRemarks}` : '',
      item.tutorFeedback ? `Tutor feedback: ${item.tutorFeedback}` : '',
      item.weakAreas ? `Needs improvement: ${item.weakAreas}` : '',
      'Full details are in the Student Portal.',
    ];
    return lines.filter(Boolean).join('\n');
  }
  const kind = mode === 'homework' ? 'Homework' : 'Assignment';
  const lines = [
    `${parent},`,
    `${kind} update for ${student} – Tuition Wallah`,
    `${kind}: ${item.title}${item.subject ? ` (${item.subject})` : ''}`,
    item.due_date ? `Due date: ${formatDateIN(item.due_date)}` : '',
    item.submission ? `Status: ${statusLabel(item.submission.status)}` : 'Status: Not submitted yet',
    item.submission?.tutor_feedback ? `Tutor feedback: ${item.submission.tutor_feedback}` : '',
    'Please open the Student Portal for details.',
  ];
  return lines.filter(Boolean).join('\n');
}

const WhatsAppParentButton: React.FC<{ mode: Mode; item: any }> = ({ mode, item }) => {
  if (!item.guardianMobile) return <span className="text-[11px] text-slate-500">Parent WhatsApp number not available</span>;
  return (
    <a
      href={getWhatsAppLink(item.guardianMobile, parentMessage(mode, item))}
      target="_blank"
      rel="noopener noreferrer"
      className="px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#1ebe5b] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
      title="Send this update to the parent on WhatsApp"
    >
      <MessageCircle className="w-4 h-4" /> Send to Parent on WhatsApp
    </a>
  );
};

export const TutorAcademics: React.FC<Props> = ({ mode, students, showToast }) => {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [attachment, setAttachment] = useState<{ fileId: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [reviewBusy, setReviewBusy] = useState<string | null>(null);

  const [studentId, setStudentId] = useState('');
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [testDate, setTestDate] = useState(new Date().toISOString().slice(0, 10));
  const [chapter, setChapter] = useState('');
  const [maxMarks, setMaxMarks] = useState('');
  const [marksObtained, setMarksObtained] = useState('');
  const [gradeRemarks, setGradeRemarks] = useState('');
  const [tutorFeedback, setTutorFeedback] = useState('');
  const [syllabusCoverage, setSyllabusCoverage] = useState('');
  const [conceptualClarity, setConceptualClarity] = useState('');
  const [keyStrengths, setKeyStrengths] = useState('');
  const [weakAreas, setWeakAreas] = useState('');
  const [improvementPlan, setImprovementPlan] = useState('');

  const isTests = mode === 'tests';
  const titleText = mode === 'homework' ? 'Homework' : mode === 'assignments' ? 'Assignments' : 'Test & Results';
  const Icon = mode === 'homework' ? BookOpenCheck : mode === 'assignments' ? ClipboardList : Award;

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await portalFetch<any[]>(`/api/tutor/${mode}`, { role: 'TUTOR' });
      setItems(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err?.message || `Could not load ${mode}.`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    setShowForm(false);
    setFormError(null);
    setAttachment(null);
  }, [mode]);

  useEffect(() => {
    if (!studentId && students.length > 0) setStudentId(students[0].id);
  }, [students, studentId]);

  const resetForm = () => {
    setTitle(''); setSubject(''); setDescription(''); setDueDate(''); setChapter('');
    setMaxMarks(''); setMarksObtained(''); setGradeRemarks(''); setTutorFeedback('');
    setSyllabusCoverage(''); setConceptualClarity(''); setKeyStrengths(''); setWeakAreas(''); setImprovementPlan('');
    setAttachment(null); setFormError(null); setTestDate(new Date().toISOString().slice(0, 10));
  };

  const handleAttachment = async (file: File | undefined) => {
    if (!file) return;
    setFormError(null);
    setUploading(true);
    try {
      const purpose = mode === 'homework' ? 'homework_attachment' : 'assignment_attachment';
      const uploaded = await uploadPortalFile('TUTOR', purpose, file);
      setAttachment({ fileId: uploaded.id, name: uploaded.original_name || file.name });
      showToast('Attachment uploaded to private storage.');
    } catch (err: any) {
      setFormError(err?.message || 'Could not upload the attachment.');
    } finally {
      setUploading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setBusy(true);
    try {
      let body: any;
      if (isTests) {
        body = {
          studentId, title, testDate, subject, chapter, maxMarks: Number(maxMarks), marksObtained: Number(marksObtained),
          gradeRemarks, tutorFeedback, syllabusCoverage, conceptualClarity, keyStrengths, weakAreas, improvementPlan,
        };
      } else {
        body = {
          studentId, title, subject, description, dueDate,
          ...(attachment ? { fileId: attachment.fileId } : {}),
        };
      }
      await portalFetch(`/api/tutor/${mode}`, { role: 'TUTOR', method: 'POST', body });
      showToast(isTests ? 'Test marks saved. The admin must publish the result before the student can see it.' : `${titleText} published to the student.`);
      resetForm();
      setShowForm(false);
      await load();
    } catch (err: any) {
      setFormError(err?.message || `Could not create ${titleText}.`);
    } finally {
      setBusy(false);
    }
  };

  const reviewSubmission = async (submissionId: string, status: 'COMPLETED' | 'CORRECTION_REQUIRED') => {
    const text = (feedback[submissionId] || '').trim();
    if (status === 'CORRECTION_REQUIRED' && text.length < 3) {
      setError('Write feedback explaining what correction is needed.');
      return;
    }
    setReviewBusy(submissionId);
    setError(null);
    try {
      const base = mode === 'homework' ? 'homework' : 'assignments';
      await portalFetch(`/api/tutor/${base}/submissions/${submissionId}`, {
        role: 'TUTOR', method: 'PATCH', body: { status, feedback: text },
      });
      showToast(status === 'COMPLETED' ? 'Submission marked completed.' : 'Correction requested from the student.');
      setFeedback((p) => ({ ...p, [submissionId]: '' }));
      await load();
    } catch (err: any) {
      setError(err?.message || 'Could not save the review.');
    } finally {
      setReviewBusy(null);
    }
  };

  const deleteTest = async (id: string) => {
    if (!window.confirm('Delete this unpublished test and its marks?')) return;
    try {
      await portalFetch(`/api/tutor/tests/${id}`, { role: 'TUTOR', method: 'DELETE' });
      showToast('Test deleted.');
      await load();
    } catch (err: any) {
      setError(err?.message || 'Could not delete the test.');
    }
  };

  const studentName = (id: string) => students.find((s) => s.id === id)?.studentName || id;
  const studentCode = (id: string) => students.find((s) => s.id === id)?.reqCode || id;

  return (
    <div className="space-y-5">
      <SectionHeader
        title={titleText}
        subtitle={mode === 'homework'
          ? 'Publish homework to an assigned student. Review their PDF or image submission and give feedback.'
          : mode === 'assignments'
          ? 'Create assignments with instructions, attachments and a deadline. Review submissions and give remarks.'
          : 'Add test marks and progress notes. Students see a result only after the admin publishes it.'}
        icon={Icon}
        actions={<button type="button" onClick={() => { setShowForm((s) => !s); setFormError(null); }} className="px-4 py-2.5 rounded-2xl tw-goldbtn bg-[#F5B800] hover:bg-[#FFD24D] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"><Plus className="w-4 h-4" /> {showForm ? 'Close Form' : isTests ? 'Add Test Marks' : `New ${mode === 'homework' ? 'Homework' : 'Assignment'}`}</button>}
      />

      {error && <Notice tone="error">{error}</Notice>}

      {showForm && (
        <form onSubmit={handleCreate} className="structural-card !transform-none p-4 sm:p-5 space-y-4 border-2 !border-sky-200 dark:!border-slate-700">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-sm text-[#1A1405] dark:text-white flex items-center gap-2"><Send className="w-4 h-4 text-[#9A6B00]" /> {isTests ? 'Add Test & Performance Details' : `Create ${mode === 'homework' ? 'Homework' : 'Assignment'}`}</h3>
            <button type="button" onClick={() => setShowForm(false)} className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
          {formError && <Notice tone="error">{formError}</Notice>}
          {students.length === 0 ? <Notice tone="warning">No students are assigned to you yet.</Notice> : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Assigned Student (HW ID)</label>
                  <select value={studentId} onChange={(e) => setStudentId(e.target.value)} className={inp} required>
                    {students.map((s) => <option key={s.id} value={s.id}>{s.reqCode} – {s.studentName}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>{isTests ? 'Test Name' : mode === 'homework' ? 'Homework Title' : 'Assignment Title'}</label>
                  <input value={title} onChange={(e) => setTitle(e.target.value)} className={inp} required maxLength={160} placeholder={isTests ? 'Example: Unit Test 2 – Algebra' : 'Example: Chapter 5 practice questions'} />
                </div>
                <div>
                  <label className={labelCls}>Subject</label>
                  <input value={subject} onChange={(e) => setSubject(e.target.value)} className={inp} required maxLength={80} placeholder="Example: Mathematics" />
                </div>
                {!isTests && (
                  <>
                    <div>
                      <label className={labelCls}>{mode === 'homework' ? 'Due Date' : 'Deadline'}</label>
                      <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inp} required />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>{mode === 'homework' ? 'Description / Instructions' : 'Instructions'}</label>
                      <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={3000} className={`${inp} resize-y`} placeholder="Write clear instructions for the student…" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>Attachment (optional PDF or image, max 3 MB PDF / optimized image)</label>
                      {attachment ? (
                        <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 px-3.5 py-2.5 text-xs">
                          <span className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-200 min-w-0"><Paperclip className="w-4 h-4 shrink-0" /><span className="truncate">{attachment.name}</span></span>
                          <button type="button" onClick={() => setAttachment(null)} className="text-xs font-bold text-rose-700 cursor-pointer">Remove</button>
                        </div>
                      ) : (
                        <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-sky-50 dark:bg-slate-900 border-2 border-dashed border-sky-300 dark:border-slate-600 text-xs font-bold text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-200 cursor-pointer">
                          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />} {uploading ? 'Uploading…' : 'Upload Attachment'}
                          <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" className="hidden" disabled={uploading} onChange={(e) => { handleAttachment(e.target.files?.[0]); e.target.value = ''; }} />
                        </label>
                      )}
                    </div>
                  </>
                )}
                {isTests && (
                  <>
                    <div>
                      <label className={labelCls}>Test Date</label>
                      <input type="date" value={testDate} onChange={(e) => setTestDate(e.target.value)} className={inp} required />
                    </div>
                    <div>
                      <label className={labelCls}>Chapter / Topic</label>
                      <input value={chapter} onChange={(e) => setChapter(e.target.value)} className={inp} maxLength={200} placeholder="Example: Linear Equations" />
                    </div>
                    <div>
                      <label className={labelCls}>Maximum Marks</label>
                      <input type="number" min="1" step="0.5" value={maxMarks} onChange={(e) => setMaxMarks(e.target.value)} className={inp} required placeholder="Example: 50" />
                    </div>
                    <div>
                      <label className={labelCls}>Marks Obtained</label>
                      <input type="number" min="0" step="0.5" value={marksObtained} onChange={(e) => setMarksObtained(e.target.value)} className={inp} required placeholder="Example: 42" />
                    </div>
                    <div>
                      <label className={labelCls}>Grade / Remarks (optional, entered by you)</label>
                      <input value={gradeRemarks} onChange={(e) => setGradeRemarks(e.target.value)} className={inp} maxLength={200} placeholder="Example: A2 – Good" />
                    </div>
                    <div>
                      <label className={labelCls}>Tutor Feedback</label>
                      <input value={tutorFeedback} onChange={(e) => setTutorFeedback(e.target.value)} className={inp} maxLength={1500} placeholder="Short feedback for the student" />
                    </div>
                    <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-sky-100 dark:border-slate-700">
                      <div><label className={labelCls}>Syllabus Coverage</label><textarea rows={2} value={syllabusCoverage} onChange={(e) => setSyllabusCoverage(e.target.value)} className={`${inp} resize-y`} /></div>
                      <div><label className={labelCls}>Conceptual Clarity</label><textarea rows={2} value={conceptualClarity} onChange={(e) => setConceptualClarity(e.target.value)} className={`${inp} resize-y`} /></div>
                      <div><label className={labelCls}>Key Strengths</label><textarea rows={2} value={keyStrengths} onChange={(e) => setKeyStrengths(e.target.value)} className={`${inp} resize-y`} /></div>
                      <div><label className={labelCls}>Weak Areas</label><textarea rows={2} value={weakAreas} onChange={(e) => setWeakAreas(e.target.value)} className={`${inp} resize-y`} /></div>
                      <div className="sm:col-span-2"><label className={labelCls}>Improvement Plan</label><textarea rows={2} value={improvementPlan} onChange={(e) => setImprovementPlan(e.target.value)} className={`${inp} resize-y`} /></div>
                    </div>
                  </>
                )}
              </div>
              <div className="flex flex-col sm:flex-row gap-2 sm:justify-end">
                <button type="button" onClick={() => { setShowForm(false); resetForm(); }} className="px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer">Cancel</button>
                <button type="submit" disabled={busy || uploading} className="px-5 py-2.5 rounded-2xl tw-goldbtn bg-[#F5B800] hover:bg-[#FFD24D] text-white text-xs font-black flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer">
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} {isTests ? 'Save Test Marks (Draft)' : `Publish ${mode === 'homework' ? 'Homework' : 'Assignment'}`}
                </button>
              </div>
            </>
          )}
        </form>
      )}

      {loading ? <LoadingBlock /> : items.length === 0 ? (
        <EmptyState icon={Icon} title={`No ${mode} yet`} hint={isTests ? 'Add a test after it is conducted. The admin will review and publish it.' : `Use the button above to create the first ${mode === 'homework' ? 'homework' : 'assignment'}.`} />
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div key={item.id} className="structural-card !transform-none p-4 sm:p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-black px-2 py-0.5 rounded-lg bg-sky-100 text-[#0A0A0A] dark:text-[#FFD24D] dark:bg-sky-950/70 dark:text-sky-300">{item.reqCode || studentCode(item.student_id)}</span>
                    <span className="font-black text-base text-[#1A1405] dark:text-white">{item.title}</span>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">{item.studentName || studentName(item.student_id)} • {item.subject} {item.chapter ? `• ${item.chapter}` : ''}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isTests ? (
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${item.published ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700' : 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700'}`}>{item.published ? 'Published' : 'Draft – awaiting admin'}</span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black border bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-700 flex items-center gap-1"><Clock className="w-3 h-3" /> Due {formatDateIN(item.due_date)}</span>
                  )}
                </div>
              </div>

              {isTests ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div className="rounded-xl bg-sky-50 dark:bg-slate-950/60 border border-sky-100 dark:border-slate-700 p-2.5"><div className="text-[10px] font-black uppercase text-slate-500">Test Date</div><div className="font-bold mt-0.5">{formatDateIN(item.testDate)}</div></div>
                    <div className="rounded-xl bg-sky-50 dark:bg-slate-950/60 border border-sky-100 dark:border-slate-700 p-2.5"><div className="text-[10px] font-black uppercase text-slate-500">Marks</div><div className="font-bold mt-0.5">{item.marksObtained} / {item.maxMarks}</div></div>
                    <div className="rounded-xl bg-sky-50 dark:bg-slate-950/60 border border-sky-100 dark:border-slate-700 p-2.5"><div className="text-[10px] font-black uppercase text-slate-500">Percentage</div><div className="font-bold mt-0.5">{item.percentage == null ? '—' : `${item.percentage}%`}</div></div>
                    <div className="rounded-xl bg-sky-50 dark:bg-slate-950/60 border border-sky-100 dark:border-slate-700 p-2.5"><div className="text-[10px] font-black uppercase text-slate-500">Grade / Remarks</div><div className="font-bold mt-0.5 break-words">{item.gradeRemarks || '—'}</div></div>
                  </div>
                  {(item.tutorFeedback || item.keyStrengths || item.weakAreas || item.improvementPlan || item.syllabusCoverage || item.conceptualClarity) && (
                    <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-700 p-3 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                      {item.tutorFeedback && <div><strong>Feedback:</strong> {item.tutorFeedback}</div>}
                      {item.syllabusCoverage && <div><strong>Syllabus coverage:</strong> {item.syllabusCoverage}</div>}
                      {item.conceptualClarity && <div><strong>Conceptual clarity:</strong> {item.conceptualClarity}</div>}
                      {item.keyStrengths && <div><strong>Strengths:</strong> {item.keyStrengths}</div>}
                      {item.weakAreas && <div><strong>Weak areas:</strong> {item.weakAreas}</div>}
                      {item.improvementPlan && <div><strong>Improvement plan:</strong> {item.improvementPlan}</div>}
                    </div>
                  )}
                  {!item.published && (
                    <div className="flex justify-end"><button type="button" onClick={() => deleteTest(item.id)} className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /> Delete Draft</button></div>
                  )}
                </>
              ) : (
                <>
                  {(item.description || item.instructions) && <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{item.description || item.instructions}</p>}
                  {item.attachment && <div><DownloadFileButton role="TUTOR" fileId={item.attachment.fileId} fileName={item.attachment.originalName} label={`Attachment: ${item.attachment.originalName}`} /></div>}
                  <div className="rounded-2xl border border-sky-100 dark:border-slate-700 bg-sky-50/50 dark:bg-slate-950/40 p-3.5">
                    <div className="text-xs font-black text-[#1A1405] dark:text-white mb-2 flex items-center gap-1.5"><MessageSquare className="w-4 h-4 text-[#9A6B00]" /> Student Submission</div>
                    {!item.submission ? (
                      <div className="text-xs text-slate-600 dark:text-slate-300">Not submitted yet. The student sees this {mode === 'homework' ? 'homework' : 'assignment'} in their portal.</div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${item.submission.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700' : item.submission.status === 'CORRECTION_REQUIRED' ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700' : 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-700'}`}>{statusLabel(item.submission.status)}</span>
                          <span className="text-slate-500 dark:text-slate-400">Submitted {formatDateTimeIN(item.submission.submitted_at)}</span>
                          {item.submission.file && <DownloadFileButton role="TUTOR" fileId={item.submission.file.fileId} fileName={item.submission.file.originalName} label={`Open submission: ${item.submission.file.originalName}`} />}
                        </div>
                        {item.submission.note && <div className="text-xs text-slate-700 dark:text-slate-300"><strong>Student note:</strong> {item.submission.note}</div>}
                        {item.submission.tutor_feedback && <div className="text-xs text-slate-700 dark:text-slate-300"><strong>Your previous feedback:</strong> {item.submission.tutor_feedback}</div>}
                        {item.submission.status !== 'COMPLETED' && (
                          <div className="space-y-2 pt-2 border-t border-sky-100 dark:border-slate-700">
                            <label className={labelCls}>Review Feedback</label>
                            <textarea rows={2} value={feedback[item.submission.id] || ''} onChange={(e) => setFeedback((p) => ({ ...p, [item.submission.id]: e.target.value }))} maxLength={1500} placeholder="Write feedback for the student… (required when requesting correction)" className={`${inp} resize-y`} />
                            <div className="flex flex-wrap gap-2">
                              <button type="button" disabled={reviewBusy === item.submission.id} onClick={() => reviewSubmission(item.submission.id, 'COMPLETED')} className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 disabled:opacity-60 cursor-pointer">{reviewBusy === item.submission.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />} Mark Completed</button>
                              <button type="button" disabled={reviewBusy === item.submission.id} onClick={() => reviewSubmission(item.submission.id, 'CORRECTION_REQUIRED')} className="px-4 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"><AlertCircle className="w-4 h-4" /> Request Correction</button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
              <div className="flex justify-end pt-1"><WhatsAppParentButton mode={mode} item={item} /></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
