import React, { useEffect, useState } from 'react';
import {
  GraduationCap, UserCog, Plus, Loader2, Save, UserCheck, ShieldCheck, ShieldAlert, KeyRound,
  CheckCircle2, XCircle, AlertCircle, Phone, Mail, Link2, RefreshCw, Users,
} from 'lucide-react';
import { portalFetch, formatDateTimeIN, statusLabel, currentIstPeriod } from '../../services/portalApi';
import { SectionHeader, Notice, LoadingBlock, EmptyState } from '../portal/shared';
import type { TuitionRequirement, Tutor } from '../../types';

const inp = 'w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border-2 border-sky-100 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#F5B800]';
const lbl = 'block text-[11px] font-black text-slate-600 dark:text-slate-300 mb-1';

function accountBadge(status: string) {
  if (status === 'APPROVED') return 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700';
  if (status === 'PENDING_ADMIN_APPROVAL') return 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700';
  if (status === 'SUSPENDED' || status === 'REJECTED') return 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700';
  return 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600';
}

function StudentCard({ s, tutors, showToast, onSaved }: { s: any; tutors: Tutor[]; showToast: (m: string) => void; onSaved: () => void }) {
  const [guardianName, setGuardianName] = useState(s.guardian_name || '');
  const [guardianEmail, setGuardianEmail] = useState(s.guardian_email || '');
  const [guardianMobile, setGuardianMobile] = useState(s.guardian_mobile || '');
  const [classBoard, setClassBoard] = useState(s.class_board || '');
  const [scheduledTiming, setScheduledTiming] = useState(s.scheduled_timing || '');
  const [feeRate, setFeeRate] = useState(s.fee_rate == null ? '' : String(s.fee_rate));
  const [enrolled, setEnrolled] = useState(!!s.enrolled);
  const [classesStarted, setClassesStarted] = useState(!!s.classes_started);
  const [portalEnabled, setPortalEnabled] = useState(!!s.portal_registration_enabled);
  const [assignTutor, setAssignTutor] = useState(s.assigned_tutor_id || '');
  const [busy, setBusy] = useState<string | null>(null);

  const save = async () => {
    setBusy('save');
    try {
      await portalFetch(`/api/admin/students/${encodeURIComponent(s.id)}`, {
        role: 'ADMIN', method: 'PATCH',
        body: { guardianName, guardianEmail, guardianMobile, classBoard, scheduledTiming, feeRate, enrolled, classesStarted, portalRegistrationEnabled: portalEnabled },
      });
      showToast(`Student ${s.req_code || s.id} saved.`);
      onSaved();
    } catch (err: any) { showToast(err?.message || 'Could not save student.'); }
    finally { setBusy(null); }
  };

  const assign = async () => {
    if (!assignTutor) { showToast('Select a tutor first.'); return; }
    setBusy('assign');
    try {
      await portalFetch('/api/admin/tutor-assignments', { role: 'ADMIN', method: 'POST', body: { tutorId: assignTutor, studentId: s.id } });
      showToast(`Tutor ${assignTutor} assigned to ${s.req_code || s.id}.`);
      onSaved();
    } catch (err: any) { showToast(err?.message || 'Could not assign tutor.'); }
    finally { setBusy(null); }
  };

  const toggleSuspend = async () => {
    const next = s.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    if (next === 'SUSPENDED' && !window.confirm(`Suspend ${s.student_name}? The student portal account will also be suspended.`)) return;
    setBusy('status');
    try {
      await portalFetch(`/api/admin/students/${encodeURIComponent(s.id)}`, { role: 'ADMIN', method: 'PATCH', body: { status: next } });
      showToast(next === 'SUSPENDED' ? 'Student suspended and portal access blocked.' : 'Student profile activated.');
      onSaved();
    } catch (err: any) { showToast(err?.message || 'Could not update status.'); }
    finally { setBusy(null); }
  };

  return (
    <div className="structural-card !transform-none p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-black text-xs px-2.5 py-1 rounded-lg tw-inkpill bg-[#0A0A0A] text-white">{s.req_code || s.id}</span>
            <span className="font-black text-lg text-[#1A1405] dark:text-white">{s.student_name}</span>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">{s.class_board || 'Class not set'} • {Array.isArray(s.subjects) ? s.subjects.join(', ') : ''} • {s.area || 'India'}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Linked requirement: <span className="font-mono font-bold">{s.id}</span> • Tutor: <strong>{s.tutorName || 'Not assigned'}</strong></div>
        </div>
        <div className="flex flex-wrap gap-1.5 shrink-0">
          <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${s.eligibleForRegistration ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700' : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600'}`}>{s.eligibleForRegistration ? 'Eligible to Register' : 'Registration Disabled'}</span>
          <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${accountBadge(s.accountStatus)}`}>Account: {statusLabel(s.accountStatus)}</span>
          <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${s.status === 'ACTIVE' ? 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-700' : 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700'}`}>Profile: {s.status}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div><label className={lbl}>Parent / Guardian Name</label><input value={guardianName} onChange={(e) => setGuardianName(e.target.value)} className={inp} /></div>
        <div><label className={lbl}>Guardian Email (must match at registration)</label><input type="email" value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value)} className={inp} /></div>
        <div><label className={lbl}>Guardian Mobile (10 digits)</label><input value={guardianMobile} onChange={(e) => setGuardianMobile(e.target.value)} className={inp} /></div>
        <div><label className={lbl}>Class / Board</label><input value={classBoard} onChange={(e) => setClassBoard(e.target.value)} className={inp} /></div>
        <div><label className={lbl}>Scheduled Timing</label><input value={scheduledTiming} onChange={(e) => setScheduledTiming(e.target.value)} className={inp} placeholder="Example: 5:00 PM - 6:00 PM" /></div>
        <div><label className={lbl}>Fee Rate (₹ per class) – used in monthly reports</label><input type="number" min="0" step="1" value={feeRate} onChange={(e) => setFeeRate(e.target.value)} className={inp} placeholder="Example: 500" /></div>
        <div className="sm:col-span-2 rounded-2xl border border-sky-100 dark:border-slate-700 bg-sky-50/60 dark:bg-slate-950/40 p-3 flex flex-col gap-2">
          <div className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400">Registration Eligibility – all three must be ON</div>
          <label className="flex items-center gap-2 text-xs font-bold cursor-pointer"><input type="checkbox" checked={enrolled} onChange={(e) => setEnrolled(e.target.checked)} className="w-4 h-4 accent-[#9A6B00]" /> Student is enrolled</label>
          <label className="flex items-center gap-2 text-xs font-bold cursor-pointer"><input type="checkbox" checked={classesStarted} onChange={(e) => setClassesStarted(e.target.checked)} className="w-4 h-4 accent-[#9A6B00]" /> Classes have started</label>
          <label className="flex items-center gap-2 text-xs font-bold cursor-pointer"><input type="checkbox" checked={portalEnabled} onChange={(e) => setPortalEnabled(e.target.checked)} className="w-4 h-4 accent-[#9A6B00]" /> Portal registration enabled</label>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pt-3 border-t border-sky-100 dark:border-slate-700">
        <div className="flex flex-col sm:flex-row gap-2 sm:items-end flex-1">
          <div className="flex-1 max-w-xs">
            <label className={lbl}>Assign / Change Tutor</label>
            <select value={assignTutor} onChange={(e) => setAssignTutor(e.target.value)} className={inp}>
              <option value="">-- Select Tutor --</option>
              {tutors.map((t) => <option key={t.id} value={t.id}>{t.id} – {t.fullName} ({t.status})</option>)}
            </select>
          </div>
          <button type="button" onClick={assign} disabled={!assignTutor || busy !== null} className="px-4 py-2 rounded-xl tw-inkpill bg-[#0A0A0A] hover:bg-[#1D1508] text-white text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer h-[34px]"><Link2 className="w-3.5 h-3.5" /> {busy === 'assign' ? 'Assigning…' : 'Assign Tutor'}</button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={save} disabled={busy !== null} className="px-4 py-2.5 rounded-2xl tw-goldbtn bg-[#F5B800] hover:bg-[#FFD24D] text-white text-xs font-black flex items-center gap-1.5 disabled:opacity-60 cursor-pointer">{busy === 'save' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Changes</button>
          <button type="button" onClick={toggleSuspend} disabled={busy !== null} className={`px-4 py-2.5 rounded-2xl text-xs font-black flex items-center gap-1.5 disabled:opacity-60 cursor-pointer border-2 ${s.status === 'SUSPENDED' ? 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700' : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'}`}>{s.status === 'SUSPENDED' ? <CheckCircle2 className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />} {s.status === 'SUSPENDED' ? 'Activate Student' : 'Suspend Account'}</button>
        </div>
      </div>
      {s.accountEmail && <div className="text-[11px] text-slate-500 dark:text-slate-400">Registered portal email: <strong>{s.accountEmail}</strong>. The student registers using the guardian email and mobile saved here; the admin then approves the account.</div>}
    </div>
  );
}

export const StudentsManager: React.FC<{ requirements: TuitionRequirement[]; tutors: Tutor[]; showToast: (m: string) => void }> = ({ requirements, tutors, showToast }) => {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [requirementId, setRequirementId] = useState('');
  const [studentName, setStudentName] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [guardianMobile, setGuardianMobile] = useState('');
  const [classBoard, setClassBoard] = useState('');
  const [scheduledTiming, setScheduledTiming] = useState('');
  const [feeRate, setFeeRate] = useState('');
  const [assignedTutorId, setAssignedTutorId] = useState('');
  const [enrolled, setEnrolled] = useState(false);
  const [classesStarted, setClassesStarted] = useState(false);
  const [portalEnabled, setPortalEnabled] = useState(false);

  const load = async () => {
    setLoading(true); setError(null);
    try { const data = await portalFetch<any[]>('/api/admin/students', { role: 'ADMIN' }); setStudents(Array.isArray(data) ? data : []); }
    catch (err: any) { setError(err?.message || 'Could not load students.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const availableRequirements = requirements.filter((r) => !students.some((s) => s.id === r.id));

  const pickRequirement = (id: string) => {
    setRequirementId(id);
    const r = requirements.find((x) => x.id === id);
    if (r) {
      setStudentName(r.studentName || '');
      setGuardianName(r.parentName || '');
      setClassBoard(r.classes?.join(', ') || '');
      setScheduledTiming(`${r.timeFrom || ''}${r.timeTo ? ' - ' + r.timeTo : ''}`);
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault(); setFormError(null); setBusy(true);
    try {
      await portalFetch('/api/admin/students', {
        role: 'ADMIN', method: 'POST',
        body: { requirementId, studentName, guardianName, guardianEmail, guardianMobile, classBoard, scheduledTiming, feeRate, assignedTutorId: assignedTutorId || undefined, enrolled, classesStarted, portalRegistrationEnabled: portalEnabled },
      });
      showToast('Student profile created and linked to the tuition requirement.');
      setShowForm(false); setRequirementId(''); setGuardianEmail(''); setGuardianMobile(''); setFeeRate(''); setAssignedTutorId(''); setEnrolled(false); setClassesStarted(false); setPortalEnabled(false);
      await load();
    } catch (err: any) { setFormError(err?.message || 'Could not create student profile.'); }
    finally { setBusy(false); }
  };

  const filtered = students.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [s.id, s.req_code, s.student_name, s.guardian_email, s.guardian_mobile, s.tutorName].some((v) => String(v || '').toLowerCase().includes(q));
  });

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Student Management"
        subtitle="Create student profiles from existing HW tuition requirement IDs, assign tutors, set fee rates and enable portal registration only after enrolment and classes start."
        icon={GraduationCap}
        actions={<><button onClick={load} className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs font-bold text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-200 flex items-center gap-1.5 cursor-pointer"><RefreshCw className="w-3.5 h-3.5" /> Refresh</button><button onClick={() => { setShowForm((v) => !v); setFormError(null); }} className="px-4 py-2.5 rounded-2xl tw-goldbtn bg-[#F5B800] hover:bg-[#FFD24D] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"><Plus className="w-4 h-4" /> {showForm ? 'Close Form' : 'Create Student Profile'}</button></>}
      />
      {error && <Notice tone="error">{error}</Notice>}
      {showForm && (
        <form onSubmit={create} className="structural-card !transform-none p-4 sm:p-5 space-y-4 border-2 !border-sky-200 dark:!border-slate-700">
          <div className="font-black text-sm text-[#1A1405] dark:text-white">Create Student Profile from Tuition Requirement</div>
          {formError && <Notice tone="error">{formError}</Notice>}
          {availableRequirements.length === 0 ? <Notice tone="warning">No unlinked tuition requirements are available. Create a tuition requirement first in Requirements, then return here.</Notice> : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div><label className={lbl}>Existing Tuition Requirement (HW ID) *</label><select value={requirementId} onChange={(e) => pickRequirement(e.target.value)} className={inp} required><option value="">-- Select HW Requirement --</option>{availableRequirements.map((r) => <option key={r.id} value={r.id}>{r.reqCode || r.id} – {r.studentName} ({r.classes?.join(', ')})</option>)}</select></div>
                <div><label className={lbl}>Student Name *</label><input value={studentName} onChange={(e) => setStudentName(e.target.value)} className={inp} required /></div>
                <div><label className={lbl}>Parent / Guardian Name</label><input value={guardianName} onChange={(e) => setGuardianName(e.target.value)} className={inp} /></div>
                <div><label className={lbl}>Guardian Email * (for portal registration)</label><input type="email" value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value)} className={inp} required /></div>
                <div><label className={lbl}>Guardian Mobile * (10 digits)</label><input value={guardianMobile} onChange={(e) => setGuardianMobile(e.target.value)} className={inp} required /></div>
                <div><label className={lbl}>Class / Board</label><input value={classBoard} onChange={(e) => setClassBoard(e.target.value)} className={inp} /></div>
                <div><label className={lbl}>Scheduled Timing</label><input value={scheduledTiming} onChange={(e) => setScheduledTiming(e.target.value)} className={inp} /></div>
                <div><label className={lbl}>Fee Rate (₹ per class)</label><input type="number" min="0" value={feeRate} onChange={(e) => setFeeRate(e.target.value)} className={inp} placeholder="Example: 500" /></div>
                <div><label className={lbl}>Assign Tutor (optional)</label><select value={assignedTutorId} onChange={(e) => setAssignedTutorId(e.target.value)} className={inp}><option value="">-- Assign later --</option>{tutors.map((t) => <option key={t.id} value={t.id}>{t.id} – {t.fullName} ({t.status})</option>)}</select></div>
              </div>
              <div className="rounded-2xl border border-sky-100 dark:border-slate-700 bg-sky-50/60 dark:bg-slate-950/40 p-3 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-bold">
                <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={enrolled} onChange={(e) => setEnrolled(e.target.checked)} className="w-4 h-4 accent-[#9A6B00]" /> Enrolled</label>
                <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={classesStarted} onChange={(e) => setClassesStarted(e.target.checked)} className="w-4 h-4 accent-[#9A6B00]" /> Classes started</label>
                <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={portalEnabled} onChange={(e) => setPortalEnabled(e.target.checked)} className="w-4 h-4 accent-[#9A6B00]" /> Enable portal registration</label>
              </div>
              <Notice tone="info" className="!text-[11px]">A student can register only when Enrolled, Classes Started and Portal Registration Enabled are all ON. The guardian email and mobile must match exactly. No OTP is used; the admin approves the account manually.</Notice>
              <div className="flex justify-end gap-2"><button type="button" onClick={() => setShowForm(false)} className="px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer">Cancel</button><button type="submit" disabled={busy || !requirementId} className="px-5 py-2.5 rounded-2xl tw-goldbtn bg-[#F5B800] hover:bg-[#FFD24D] text-white text-xs font-black flex items-center gap-2 disabled:opacity-50 cursor-pointer">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Create Profile</button></div>
            </>
          )}
        </form>
      )}
      <div className="relative max-w-md">
        <GraduationCap className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by HW ID, student name, guardian email, mobile or tutor…" className="w-full pl-9 pr-3 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border-2 border-sky-100 dark:border-slate-700 text-xs focus:outline-none focus:border-[#F5B800]" />
      </div>
      {loading ? <LoadingBlock /> : filtered.length === 0 ? <EmptyState icon={GraduationCap} title="No student profiles found" hint="Create a profile from an existing tuition requirement." /> : (
        <div className="space-y-4">{filtered.map((s) => <StudentCard key={s.id + ':' + s.updated_at} s={s} tutors={tutors} showToast={showToast} onSaved={load} />)}</div>
      )}
    </div>
  );
};

export const AccountsManager: React.FC<{ showToast: (m: string) => void }> = ({ showToast }) => {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [resetRequests, setResetRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true); setError(null);
    try { const data = await portalFetch<any>('/api/admin/accounts', { role: 'ADMIN' }); setAccounts(data.accounts || []); setResetRequests(data.resetRequests || []); }
    catch (err: any) { setError(err?.message || 'Could not load portal accounts.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const changeStatus = async (a: any, status: string) => {
    let note = '';
    let identityVerified = false;
    if (status === 'APPROVED' && a.role === 'TUTOR' && !a.identityVerified) {
      identityVerified = window.confirm(`Approve tutor ${a.name} (${a.linked_id})?\n\nConfirm that you have manually checked the tutor's identity documents. This marks identity documents as verified.`);
      if (!identityVerified) return;
    }
    if (status === 'REJECTED' || status === 'SUSPENDED') {
      note = window.prompt(status === 'REJECTED' ? 'Reason for rejecting this registration (optional):' : 'Reason for suspending this account (optional):', '') || '';
    }
    if (status === 'APPROVED' && a.role === 'STUDENT' && !window.confirm(`Approve student portal account ${a.name} (${a.linked_id})?`)) return;
    setBusyId(a.id);
    try {
      await portalFetch(`/api/admin/accounts/${a.id}`, { role: 'ADMIN', method: 'PATCH', body: { status, note, identityVerified } });
      showToast(`Account for ${a.linked_id} set to ${statusLabel(status)}.`);
      await load();
    } catch (err: any) { showToast(err?.message || 'Could not update account.'); }
    finally { setBusyId(null); }
  };

  const generateCode = async (a: any) => {
    setBusyId(a.id);
    try {
      const res = await portalFetch<any>(`/api/admin/accounts/${a.id}/reset-code`, { role: 'ADMIN', method: 'POST', body: {} });
      showToast(`Code for ${a.linked_id}: ${res.code}. Give it to the account holder. It is valid for 10 minutes.`);
      await load();
    } catch (err: any) { showToast(err?.message || 'Could not generate reset code.'); }
    finally { setBusyId(null); }
  };
  const codeIsLive = (r: any) => !!r.code && !!r.code_expires_at && new Date(r.code_expires_at).getTime() > Date.now();

  const filtered = accounts.filter((a) => (roleFilter === 'ALL' || a.role === roleFilter) && (statusFilter === 'ALL' || a.status === statusFilter));
  const openRequests = resetRequests.filter((r) => r.status === 'OPEN');

  return (
    <div className="space-y-5">
      <SectionHeader title="User Accounts & Registration" subtitle="Approve, reject, suspend or reactivate Tutor and Student portal accounts. Phone matching is shown as 'Phone Number Matched', never as phone verified." icon={UserCog} actions={<button onClick={load} className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-xs font-bold text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-200 flex items-center gap-1.5 cursor-pointer"><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>} />
      {error && <Notice tone="error">{error}</Notice>}

      {openRequests.length > 0 && (
        <div className="structural-card !transform-none p-4 border-2 !border-amber-200 dark:!border-amber-800 space-y-2">
          <div className="font-black text-sm text-amber-900 dark:text-amber-200 flex items-center gap-2"><KeyRound className="w-4 h-4" /> Forgot Password Requests ({openRequests.length})</div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300">Verify the person's identity through your registered contact channel. Give the 6-digit code to the account holder. The code is valid for 10 minutes. The tutor/student sets their own new password with it.</p>
          {openRequests.map((r) => {
            const a = accounts.find((x) => x.id === r.account_id);
            const live = codeIsLive(r);
            return (
            <div key={r.id} className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div><strong>{r.role}</strong> • {r.identifier}{r.note ? ` • “${r.note}”` : ''}<div className="text-[10px] text-slate-500 mt-0.5">Requested {formatDateTimeIN(r.created_at)}</div></div>
              {r.account_id ? (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {live ? (
                    <span className="px-3 py-1.5 rounded-xl bg-[#0A0A0A] text-[#FFD24D] font-mono font-black tracking-[0.25em] text-base border border-[#F5B800]/60">{r.code}</span>
                  ) : (
                    <span className="text-[11px] font-bold text-rose-600 dark:text-rose-300">{r.code ? 'Code expired' : 'No code yet'}</span>
                  )}
                  {live && <span className="text-[10px] text-slate-500">Valid for 10 min</span>}
                  {a && <button onClick={() => generateCode(a)} disabled={busyId === a.id} className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black cursor-pointer disabled:opacity-60">{live ? 'New Code' : 'Generate Code'}</button>}
                </div>
              ) : <span className="text-[11px] text-slate-500">No matching account found</span>}
            </div>
          ); })}
          <p className="text-[10px] text-slate-500 pt-1">Note: codes are not sent by SMS or email. Share the code yourself. Each code works once and for 10 minutes only.</p>
        </div>
      )}

      <div className="structural-card !transform-none p-4 flex flex-col sm:flex-row gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[['ALL', 'All Roles'], ['TUTOR', 'Tutors'], ['STUDENT', 'Students']].map(([v, l]) => <button key={v} onClick={() => setRoleFilter(v)} className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${roleFilter === v ? 'tw-inkpill bg-[#0A0A0A] text-white' : 'bg-sky-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'}`}>{l}</button>)}
        </div>
        <div className="flex flex-wrap gap-1.5 sm:ml-auto">
          {[['ALL', 'All Statuses'], ['PENDING_ADMIN_APPROVAL', 'Pending'], ['APPROVED', 'Approved'], ['REJECTED', 'Rejected'], ['SUSPENDED', 'Suspended']].map(([v, l]) => <button key={v} onClick={() => setStatusFilter(v)} className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${statusFilter === v ? 'tw-goldbtn bg-[#F5B800] text-white' : 'bg-sky-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'}`}>{l}</button>)}
        </div>
      </div>

      {loading ? <LoadingBlock /> : filtered.length === 0 ? <EmptyState icon={UserCog} title="No portal accounts found" hint="Tutor and student registrations will appear here for approval." /> : (
        <div className="space-y-3">
          {filtered.map((a) => (
            <div key={a.id} className="structural-card !transform-none p-4 sm:p-5">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black ${a.role === 'TUTOR' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300' : 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'}`}>{a.role}</span>
                    <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg tw-inkpill bg-[#0A0A0A] text-white">{a.linked_id}</span>
                    <span className="font-black text-base text-[#1A1405] dark:text-white">{a.name}</span>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${accountBadge(a.status)}`}>{statusLabel(a.status)}</span>
                    {a.role === 'TUTOR' && <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${a.identityVerified ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-amber-100 text-amber-900 border-amber-300'}`}>{a.identityVerified ? 'Identity Documents Verified' : 'Identity Verification Pending'}</span>}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300 mt-2.5">
                    <span className="flex items-center gap-1.5 min-w-0"><Mail className="w-3.5 h-3.5 text-[#9A6B00] shrink-0" /><span className="truncate">{a.email}</span></span>
                    <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-[#9A6B00] shrink-0" />{a.phone} <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">• Phone Number Matched</span></span>
                    <span>Registered {formatDateTimeIN(a.created_at)}</span>
                    <span>Last login: {a.last_login_at ? formatDateTimeIN(a.last_login_at) : 'Never'}</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  {a.status === 'PENDING_ADMIN_APPROVAL' && <button onClick={() => changeStatus(a, 'APPROVED')} disabled={busyId === a.id} className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 disabled:opacity-60 cursor-pointer">{busyId === a.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />} Approve</button>}
                  {a.status === 'PENDING_ADMIN_APPROVAL' && <button onClick={() => changeStatus(a, 'REJECTED')} disabled={busyId === a.id} className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border-2 border-rose-200 text-xs font-black flex items-center gap-1.5 cursor-pointer"><XCircle className="w-3.5 h-3.5" /> Reject</button>}
                  {a.status === 'APPROVED' && <button onClick={() => changeStatus(a, 'SUSPENDED')} disabled={busyId === a.id} className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border-2 border-rose-200 text-xs font-black flex items-center gap-1.5 cursor-pointer"><ShieldAlert className="w-3.5 h-3.5" /> Suspend</button>}
                  {(a.status === 'SUSPENDED' || a.status === 'REJECTED') && <button onClick={() => changeStatus(a, 'APPROVED')} disabled={busyId === a.id} className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"><CheckCircle2 className="w-3.5 h-3.5" /> {a.status === 'SUSPENDED' ? 'Reactivate' : 'Approve'}</button>}
                  <button onClick={() => generateCode(a)} disabled={busyId === a.id} className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border-2 border-sky-200 dark:border-slate-600 text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-200 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60"><KeyRound className="w-3.5 h-3.5" /> Reset Code</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
