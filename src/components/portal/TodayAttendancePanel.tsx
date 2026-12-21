import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Clock, CalendarX2, Loader2, AlertCircle, UserCheck } from 'lucide-react';
import { portalFetch, formatDateIN, currentIstPeriod } from '../../services/portalApi';

interface Props {
  onChanged?: () => void;
  showToast: (msg: string) => void;
}

export const TodayAttendancePanel: React.FC<Props> = ({ onChanged, showToast }) => {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState<string | null>(null);
  const today = currentIstPeriod().date;

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await portalFetch<any[]>('/api/tutor/students', { role: 'TUTOR' });
      setStudents(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err?.message || 'Could not load your students.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const markPresent = async (studentId: string) => {
    setBusyId(studentId);
    setError(null);
    try {
      const rec = await portalFetch<any>('/api/tutor/attendance', {
        role: 'TUTOR',
        method: 'POST',
        body: { studentId, status: 'PRESENT' },
      });
      setStudents((prev) => prev.map((s) => s.id === studentId ? { ...s, todayAttendance: { id: rec.id, status: 'PRESENT', checkInTime: rec.check_in_time } } : s));
      setJustSaved(studentId);
      showToast('Class completed and attendance saved.');
      onChanged?.();
      setTimeout(() => setJustSaved((cur) => (cur === studentId ? null : cur)), 2500);
    } catch (err: any) {
      setError(err?.message || 'Could not save attendance.');
    } finally {
      setBusyId(null);
    }
  };

  const markAbsent = async (studentId: string) => {
    setBusyId(studentId);
    setError(null);
    try {
      const rec = await portalFetch<any>('/api/tutor/attendance', {
        role: 'TUTOR',
        method: 'POST',
        body: { studentId, status: 'ABSENT' },
      });
      setStudents((prev) => prev.map((s) => s.id === studentId ? { ...s, todayAttendance: { id: rec.id, status: 'CLASS_NOT_HELD', reason: rec.reason } } : s));
      showToast('Saved: Absent. This is not counted as a completed class.');
      onChanged?.();
    } catch (err: any) {
      setError(err?.message || 'Could not save this entry.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
          <Clock className="w-4 h-4 text-[#9A6B00]" /> Today: {formatDateIN(today)} (India time)
        </div>
        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-sky-100 text-[#0A0A0A] dark:text-[#FFD24D] dark:bg-sky-950/60 dark:text-sky-300 border border-sky-200 dark:border-sky-700">
          {students.filter((s) => !s.todayAttendance).length} pending • {students.filter((s) => s.todayAttendance?.status === 'PRESENT').length} completed
        </span>
      </div>
      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 p-3 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /><span>{error}</span>
        </div>
      )}
      {loading ? (
        <div className="flex items-center justify-center py-10 text-sm text-slate-500 gap-2"><Loader2 className="w-5 h-5 animate-spin text-[#9A6B00]" /> Loading students…</div>
      ) : students.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-sky-200 dark:border-slate-700 p-8 text-center text-sm text-slate-600 dark:text-slate-300">
          <UserCheck className="w-7 h-7 text-sky-400 mx-auto mb-2" />
          No students are assigned to you yet. The admin assigns students from the admin dashboard.
        </div>
      ) : (
        <div className="space-y-3">
          {students.map((s) => {
            const att = s.todayAttendance;
            const present = att?.status === 'PRESENT';
            const notHeld = att?.status === 'CLASS_NOT_HELD';
            const busy = busyId === s.id;
            return (
              <div key={s.id} className={`rounded-2xl border-2 p-4 transition-colors ${present ? 'bg-emerald-50 border-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-700' : notHeld ? 'bg-rose-50 border-rose-300 dark:bg-rose-950/40 dark:border-rose-700' : 'bg-white border-sky-100 dark:bg-slate-900 dark:border-slate-700'}`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-black text-base text-[#1A1405] dark:text-white truncate">{s.studentName}</span>
                      <span className="font-mono text-xs font-black px-2 py-0.5 rounded-lg bg-sky-100 text-[#0A0A0A] dark:text-[#FFD24D] dark:bg-sky-950/70 dark:text-sky-300">{s.reqCode}</span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 mt-1 truncate">
                      {s.classBoard || 'Class not set'}{Array.isArray(s.subjects) && s.subjects.length > 0 ? ` • ${s.subjects.join(', ')}` : ''} • {s.area || 'India'}
                    </div>
                  </div>
                  {att ? (
                    <div className={`shrink-0 rounded-2xl px-4 py-3 text-sm font-black flex items-center justify-center gap-2 border-2 ${present ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-rose-600 text-white border-rose-600'}`}>
                      {present ? <CheckCircle2 className="w-5 h-5" /> : <CalendarX2 className="w-5 h-5" />}
                      <span>{present ? `Present – Saved${att.checkInTime ? ` (${att.checkInTime})` : ''}` : 'Absent – Saved'}</span>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => markPresent(s.id)}
                        className="min-h-[52px] px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 disabled:opacity-60 cursor-pointer"
                      >
                        {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5 stroke-[3]" />}
                        <span>{justSaved === s.id ? 'Saved!' : 'Present'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => markAbsent(s.id)}
                        className="min-h-[52px] px-6 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-[0.98] text-white font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-md shadow-rose-600/20 disabled:opacity-60 cursor-pointer"
                      >
                        <CalendarX2 className="w-5 h-5" /> <span>Absent</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
        Tap Present or Absent once to save today's attendance. The date and time are generated by the server. A second entry for the same student on the same day is blocked. Tutors cannot edit saved attendance; contact the admin for corrections.
      </p>
    </div>
  );
};
