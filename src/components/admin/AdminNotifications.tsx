import React, { useEffect, useState } from 'react';
import { Bell, Send, Loader2, RefreshCw, Users, GraduationCap, Megaphone, History } from 'lucide-react';
import { portalFetch, formatDateTimeIN } from '../../services/portalApi';
import { SectionHeader, Notice, LoadingBlock, EmptyState } from '../portal/shared';

const inp = 'w-full px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-950 border-2 border-sky-100 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#F5B800]';

const CATEGORIES: { id: string; title: string }[] = [
  { id: 'Meeting', title: 'Meeting' },
  { id: 'Holiday', title: 'Holiday' },
  { id: 'How to improve', title: 'How to improve' },
  { id: 'Exam / Test', title: 'Exam / Test' },
  { id: 'Payment', title: 'Payment' },
  { id: 'General', title: 'General' },
];

const TEMPLATES: Record<string, { title: string; body: string }> = {
  Meeting: {
    title: 'Meeting announcement',
    body: 'All are invited to an online meeting on [date] at [time].\nAgenda: [points]\nJoin link: [link]',
  },
  Holiday: {
    title: 'Holiday notice',
    body: 'Classes will not be held on [date] because of [reason].\nRegular classes will resume on [date].',
  },
  'How to improve': {
    title: 'How to improve your classes',
    body: 'Please follow these points:\n1. Start each class on time.\n2. Give short homework after every class.\n3. Submit the monthly report before the due date.',
  },
  'Exam / Test': {
    title: 'Upcoming test / exam',
    body: 'Students will have a test on [date] for [subject].\nChapters: [chapters]',
  },
  Payment: {
    title: 'Payment update',
    body: 'Payment for [month] will be done on [date].',
  },
  General: { title: '', body: '' },
};

export const AdminNotifications: React.FC<{ showToast: (msg: string) => void }> = ({ showToast }) => {
  const [category, setCategory] = useState('Meeting');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [link, setLink] = useState('');
  const [toTutors, setToTutors] = useState(true);
  const [toStudents, setToStudents] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [history, setHistory] = useState<any[]>([]);
  const [totals, setTotals] = useState({ totalTutors: 0, totalStudents: 0 });
  const [histLoading, setHistLoading] = useState(true);

  const loadHistory = async () => {
    setHistLoading(true);
    try {
      const data = await portalFetch<any>('/api/admin/notifications', { role: 'ADMIN' });
      setHistory(Array.isArray(data?.broadcasts) ? data.broadcasts : []);
      setTotals({ totalTutors: data?.totalTutors || 0, totalStudents: data?.totalStudents || 0 });
    } catch (err: any) {
      showToast(err?.message || 'Could not load sent notifications.');
    } finally {
      setHistLoading(false);
    }
  };

  useEffect(() => { loadHistory(); }, []);

  const pickCategory = (id: string) => {
    setCategory(id);
    const t = TEMPLATES[id];
    if (t && (!title.trim() || Object.values(TEMPLATES).some((x) => x.title === title.trim()))) setTitle(t.title);
    if (t && (!message.trim() || Object.values(TEMPLATES).some((x) => x.body === message.trim()))) setMessage(t.body);
  };

  const send = async () => {
    setError(null);
    if (!title.trim()) { setError('Please enter a notification title.'); return; }
    if (!message.trim()) { setError('Please type the message for tutors / parents.'); return; }
    if (!toTutors && !toStudents) { setError('Select at least one audience: tutors or students / parents.'); return; }
    const audience = toTutors && toStudents ? 'ALL' : toTutors ? 'TUTORS' : 'STUDENTS';
    setBusy(true);
    try {
      const res = await portalFetch<any>('/api/admin/notifications/broadcast', {
        role: 'ADMIN', method: 'POST', body: { audience, category, title: title.trim(), body: message.trim(), link: link.trim() },
      });
      showToast(`Notification sent to ${res.tutors} tutor(s) and ${res.students} student(s) / parent(s).`);
      setTitle('');
      setMessage('');
      setLink('');
      setCategory('General');
      await loadHistory();
    } catch (err: any) {
      setError(err?.message || 'Could not send the notification.');
    } finally {
      setBusy(false);
    }
  };

  const audienceLabel = (b: any) => {
    const parts: string[] = [];
    if (b.tutors > 0) parts.push(`${b.tutors} tutor(s)`);
    if (b.students > 0) parts.push(`${b.students} student(s) / parent(s)`);
    return parts.join(' and ') || 'No recipients';
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Notifications"
        subtitle="Send one notification to all tutors, all students / parents, or both. It appears in their Notifications tab and dashboard."
        icon={Bell}
        actions={
          <button type="button" onClick={loadHistory} disabled={histLoading} className="px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border-2 border-sky-100 dark:border-slate-700 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60">
            {histLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Refresh
          </button>
        }
      />

      <div className="structural-card !transform-none p-4 sm:p-6 space-y-4">
        <div>
          <div className="text-xs font-black uppercase tracking-wider text-[#9A6B00] dark:text-[#F5B800] mb-2">1. Choose a topic</div>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => pickCategory(c.id)}
                className={`px-3.5 py-2 rounded-2xl text-xs font-black border-2 cursor-pointer transition-all ${category === c.id ? 'bg-[#F5B800] text-black border-[#F5B800]' : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-sky-100 dark:border-slate-700 hover:border-[#F5B800]'}`}
              >
                {c.title}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs font-black uppercase tracking-wider text-[#9A6B00] dark:text-[#F5B800] mb-2">2. Who will receive it?</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 cursor-pointer ${toTutors ? 'border-[#9A6B00] bg-amber-50 dark:bg-amber-950/30' : 'border-sky-100 dark:border-slate-700 bg-white dark:bg-slate-950'}`}>
              <input type="checkbox" checked={toTutors} onChange={(e) => setToTutors(e.target.checked)} className="w-4 h-4 accent-[#9A6B00]" />
              <Users className="w-4 h-4 text-[#9A6B00] shrink-0" />
              <span className="text-xs font-black text-slate-800 dark:text-slate-100">All Tutors <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400">{totals.totalTutors} tutor(s)</span></span>
            </label>
            <label className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 cursor-pointer ${toStudents ? 'border-[#9A6B00] bg-amber-50 dark:bg-amber-950/30' : 'border-sky-100 dark:border-slate-700 bg-white dark:bg-slate-950'}`}>
              <input type="checkbox" checked={toStudents} onChange={(e) => setToStudents(e.target.checked)} className="w-4 h-4 accent-[#9A6B00]" />
              <GraduationCap className="w-4 h-4 text-[#9A6B00] shrink-0" />
              <span className="text-xs font-black text-slate-800 dark:text-slate-100">All Students / Parents <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400">{totals.totalStudents} student(s)</span></span>
            </label>
          </div>
        </div>

        <div>
          <div className="text-xs font-black uppercase tracking-wider text-[#9A6B00] dark:text-[#F5B800] mb-2">3. Write the notification</div>
          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-black text-slate-600 dark:text-slate-300 mb-1">Title *</label>
              <input value={title} onChange={(e) => { setTitle(e.target.value); if (error) setError(null); }} maxLength={140} placeholder="e.g. Meeting on Sunday at 6 PM" className={inp} />
            </div>
            <div>
              <label className="block text-[11px] font-black text-slate-600 dark:text-slate-300 mb-1">Message *</label>
              <textarea value={message} onChange={(e) => { setMessage(e.target.value); if (error) setError(null); }} rows={4} maxLength={2000} placeholder="Type the meeting date and time, holiday date, or tips to improve classes..." className={`${inp} resize-y`} />
            </div>
            <div>
              <label className="block text-[11px] font-black text-slate-600 dark:text-slate-300 mb-1">Link (optional)</label>
              <input value={link} onChange={(e) => setLink(e.target.value)} maxLength={200} placeholder="e.g. https://meet.google.com/... or a form link" className={inp} />
            </div>
          </div>
        </div>

        {error && <Notice tone="error">{error}</Notice>}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-sky-100 dark:border-slate-700">
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            The notification is saved for every selected tutor and student. Each person sees it under <strong>Notifications</strong> in their portal.
          </p>
          <button type="button" onClick={send} disabled={busy} className="shrink-0 px-6 py-3 rounded-2xl tw-goldbtn bg-[#F5B800] hover:bg-[#FFD24D] text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} {busy ? 'Sending…' : 'Send Notification'}
          </button>
        </div>
      </div>

      <div className="structural-card !transform-none p-4 sm:p-6 space-y-3">
        <div className="flex items-center gap-2 font-black text-sm text-[#1A1405] dark:text-white">
          <History className="w-4 h-4 text-[#9A6B00]" /> Sent notifications
        </div>
        {histLoading ? <LoadingBlock label="Loading sent notifications…" /> : history.length === 0 ? (
          <EmptyState icon={Megaphone} title="No notifications sent yet" hint="Your first notification will appear here after you send it." />
        ) : (
          <div className="space-y-2.5">
            {history.map((b) => (
              <div key={b.key} className="rounded-2xl border border-sky-100 dark:border-slate-700 bg-white dark:bg-slate-950/50 p-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div className="font-black text-sm text-[#1A1405] dark:text-white">{b.title}</div>
                  <div className="text-[10px] text-slate-400 shrink-0">{formatDateTimeIN(b.createdAt)}</div>
                </div>
                {b.body && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 whitespace-pre-wrap leading-relaxed">{b.body}</p>}
                {b.link && <div className="text-[11px] text-[#9A6B00] dark:text-[#F5B800] mt-1 break-all">{b.link}</div>}
                <div className="text-[10px] font-black uppercase tracking-wide text-emerald-700 dark:text-emerald-300 mt-1.5">Sent to {audienceLabel(b)}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
