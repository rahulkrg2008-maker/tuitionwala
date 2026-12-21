import React, { useEffect, useState } from 'react';
import {
  ArrowLeft, Eye, EyeOff, Lock, KeyRound, Mail, Phone, UserCheck, GraduationCap, BookOpen,
  ShieldCheck, CheckCircle2, AlertCircle, Loader2, ArrowRight, Smartphone, BadgeCheck,
} from 'lucide-react';
import { LOGO_IMG } from '../../assets/images';
import { portalFetch, portalSession, PortalApiError } from '../../services/portalApi';
import { Notice } from './shared';

type Role = 'tutor' | 'student';
type Mode = 'login' | 'register';

interface Props {
  role: Role;
  mode: Mode;
  onModeChange: (mode: Mode) => void;
  onSuccess: (role: 'TUTOR' | 'STUDENT', data: any) => void;
  onExit: () => void;
  onShowNotification: (msg: string) => void;
}

const inputCls = 'w-full pl-10 pr-3.5 py-3 rounded-2xl bg-white dark:bg-slate-950 border-2 border-sky-100 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 text-sm focus:outline-none focus:border-[#F5B800] focus:ring-2 focus:ring-sky-200 dark:focus:ring-sky-900 transition-all';

export const PortalAuthPage: React.FC<Props> = ({ role, mode, onModeChange, onSuccess, onExit, onShowNotification }) => {
  const isTutor = role === 'tutor';
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotNote, setForgotNote] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotStep, setForgotStep] = useState<'request' | 'reset'>('request');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Registration form
  const [regId, setRegId] = useState('');
  const [lookupName, setLookupName] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupCheckedId, setLookupCheckedId] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [pendingResult, setPendingResult] = useState<any | null>(null);

  useEffect(() => {
    setError(null);
    setForgotOpen(false);
    setForgotStep('request');
    setResetCode('');
    setNewPassword('');
    setConfirmNewPassword('');
    setSuccessMsg(null);
    setPendingResult(null);
    setPassword('');
  }, [role, mode]);

  const title = isTutor ? 'Tutor Portal' : 'Student Portal';
  const subtitle = isTutor
    ? 'For registered Tuition Wallah tutors. Use your Tutor ID and password.'
    : 'For enrolled students and their parent/guardian. Use your HW Student ID and password.';

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await portalFetch<any>(`/api/portal/${role}/login`, {
        role: isTutor ? 'TUTOR' : 'STUDENT',
        method: 'POST',
        body: { identifier: identifier.trim(), password },
      });
      portalSession.setToken(isTutor ? 'TUTOR' : 'STUDENT', data.token);
      onShowNotification(isTutor ? 'Tutor login successful.' : 'Student login successful.');
      setPassword('');
      onSuccess(isTutor ? 'TUTOR' : 'STUDENT', data);
    } catch (err: any) {
      setError(err instanceof PortalApiError ? err.message : 'Could not log in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleLookup = async () => {
    setError(null);
    if (!regId.trim()) { setError(`Enter your ${isTutor ? 'Tutor ID' : 'Student ID / HW Tuition ID'} first.`); return; }
    setLookupBusy(true);
    setLookupName('');
    setLookupCheckedId('');
    try {
      const data = await portalFetch<any>(`/api/portal/${role}/lookup`, {
        role: isTutor ? 'TUTOR' : 'STUDENT',
        method: 'POST',
        body: isTutor ? { tutorId: regId.trim() } : { studentId: regId.trim() },
      });
      setLookupName(data.fullName || data.studentName || '');
      setLookupCheckedId((data.tutorId || data.studentId || regId).toUpperCase());
    } catch (err: any) {
      setError(err instanceof PortalApiError ? err.message : 'Could not verify this ID.');
    } finally {
      setLookupBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (regPassword !== confirmPassword) { setError('Password and Confirm Password do not match.'); return; }
    if (regPassword.length < 8 || !/[A-Za-z]/.test(regPassword) || !/\d/.test(regPassword)) {
      setError('Password must be at least 8 characters and include at least one letter and one number.');
      return;
    }
    setLoading(true);
    try {
      const body: any = { email: email.trim(), phone: phone.trim(), password: regPassword, confirmPassword };
      if (isTutor) body.tutorId = regId.trim(); else body.studentId = regId.trim();
      const data = await portalFetch<any>(`/api/portal/${role}/register`, {
        role: isTutor ? 'TUTOR' : 'STUDENT',
        method: 'POST',
        body,
      });
      setPendingResult(data);
      onShowNotification('Registration submitted. It is pending admin approval.');
    } catch (err: any) {
      setError(err instanceof PortalApiError ? err.message : 'Could not complete registration. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setForgotBusy(true);
    try {
      const data = await portalFetch<any>('/api/portal/forgot-password', {
        role: isTutor ? 'TUTOR' : 'STUDENT',
        method: 'POST',
        body: { role: isTutor ? 'TUTOR' : 'STUDENT', identifier: identifier.trim(), note: forgotNote.trim() },
      });
      onShowNotification(data.message || 'Reset request sent. Ask the admin for the 6-digit code.');
      setError(null);
      setForgotNote('');
      setForgotStep('reset');
    } catch (err: any) {
      setError(err instanceof PortalApiError ? err.message : 'Could not send the password reset request.');
    } finally {
      setForgotBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmNewPassword) { setError('New password and Confirm password do not match.'); return; }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setError('Password must be at least 8 characters and include at least one letter and one number.');
      return;
    }
    setResetBusy(true);
    try {
      const data = await portalFetch<any>('/api/portal/reset-password', {
        role: isTutor ? 'TUTOR' : 'STUDENT',
        method: 'POST',
        body: { role: isTutor ? 'TUTOR' : 'STUDENT', identifier: identifier.trim(), code: resetCode.trim(), newPassword, confirmPassword: confirmNewPassword },
      });
      setForgotOpen(false);
      setForgotStep('request');
      setResetCode('');
      setNewPassword('');
      setConfirmNewPassword('');
      setSuccessMsg(data.message || 'Password reset. You can now log in with your new password.');
      onShowNotification(data.message || 'Password reset. Log in with your new password.');
    } catch (err: any) {
      setError(err instanceof PortalApiError ? err.message : 'Could not reset the password. Please try again.');
    } finally {
      setResetBusy(false);
    }
  };

  const switchRole = (next: Role) => {
    window.history.pushState(null, '', `/${next}/${mode}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  return (
    <div className="tw-panel min-h-screen relative overflow-hidden font-sans">
      <div className="absolute inset-0 opacity-[0.35] pointer-events-none" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.55) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.55) 1px, transparent 1px)', backgroundSize: '44px 44px' }} />
      <div className="relative z-10 max-w-5xl mx-auto px-4 py-5 sm:py-8">
        <div className="flex items-center justify-between gap-3 mb-6">
          <button onClick={onExit} className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-sky-200 dark:border-slate-700 text-[#1A1405] dark:text-sky-200 text-xs font-black shadow-sm hover:bg-white cursor-pointer">
            <ArrowLeft className="w-4 h-4" /><span>Back to Website</span>
          </button>
          <div className="flex items-center gap-2">
            <button onClick={() => switchRole('tutor')} className={`px-3.5 py-2 rounded-2xl text-xs font-black border-2 cursor-pointer ${isTutor ? 'tw-inkpill bg-[#0A0A0A] text-white border-[#0A0A0A]' : 'bg-white/80 text-[#0A0A0A] dark:text-[#FFD24D] border-sky-200 dark:bg-slate-900 dark:text-sky-200 dark:border-slate-700'}`}>Tutor Portal</button>
            <button onClick={() => switchRole('student')} className={`px-3.5 py-2 rounded-2xl text-xs font-black border-2 cursor-pointer ${!isTutor ? 'tw-inkpill bg-[#0A0A0A] text-white border-[#0A0A0A]' : 'bg-white/80 text-[#0A0A0A] dark:text-[#FFD24D] border-sky-200 dark:bg-slate-900 dark:text-sky-200 dark:border-slate-700'}`}>Student Portal</button>
          </div>
        </div>

        <div className="grid lg:grid-cols-[1.05fr_1fr] gap-6 items-start">
          <div className="hidden lg:block pt-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/80 dark:bg-slate-900/70 border border-sky-200 dark:border-slate-700 text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-200 text-xs font-black mb-4">
              <ShieldCheck className="w-4 h-4 text-[#9A6B00]" /> Tuition Wallah Student & Tutor Management
            </div>
            <h1 className="tw-display text-4xl sm:text-5xl font-extrabold text-[#0A0A0A] dark:text-white leading-[1.05] tracking-tight">
              One portal for <span className="tw-serif text-[#9A6B00] dark:text-[#FFD24D] text-[1.08em]">classes, attendance</span> and monthly progress.
            </h1>
            <p className="text-sm text-slate-700 dark:text-slate-300 mt-4 leading-relaxed max-w-md">
              Tutors mark daily attendance in one tap and submit the two-page monthly sheet. Students view attendance, homework, assignments, published test results and approved monthly reports.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3 max-w-md">
              {[
                { icon: UserCheck, title: 'Admin-approved accounts', text: 'No SMS OTP. Details are matched to admin records and the admin approves each account.' },
                { icon: BookOpen, title: 'One-tap attendance', text: 'Tap once to mark a completed class. Duplicate entries for the same day are blocked.' },
                { icon: BadgeCheck, title: 'Two-page monthly report', text: 'Attendance auto-fills from saved records. Both page photos are mandatory.' },
                { icon: Lock, title: 'Private by design', text: 'Private storage, role checks on every API request, and audit logs for admin actions.' },
              ].map((f) => (
                <div key={f.title} className="rounded-2xl bg-white/80 dark:bg-slate-900/60 border border-sky-100 dark:border-slate-700 p-3.5 shadow-sm">
                  <f.icon className="w-5 h-5 text-[#9A6B00] mb-1.5" />
                  <div className="text-xs font-black text-[#1A1405] dark:text-white">{f.title}</div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{f.text}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="structural-card p-5 sm:p-7 w-full !transform-none">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-white border-2 border-sky-100 dark:border-slate-700 p-1 shadow-sm overflow-hidden flex items-center justify-center">
                <img src={LOGO_IMG} alt="Tuition Wallah" className="w-full h-full object-contain" />
              </div>
              <div>
                <div className="text-[11px] font-black uppercase tracking-wider text-[#9A6B00]">Tuition Wallah</div>
                <h2 className="text-xl sm:text-2xl font-black text-[#1A1405] dark:text-white leading-tight">{title}</h2>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">{subtitle}</p>

            {error && <Notice tone="error" className="mb-4">{error}</Notice>}

            {pendingResult ? (
              <div className="space-y-4">
                <div className="rounded-3xl border-2 border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 p-5 text-center">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                  <div className="font-black text-lg text-emerald-900 dark:text-emerald-200">Registration Submitted</div>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-1">Your account is pending admin approval. You cannot log in until the admin approves it.</p>
                  <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-black">Status: PENDING_ADMIN_APPROVAL</div>
                </div>
                <div className="rounded-2xl bg-sky-50 dark:bg-slate-900 border border-sky-100 dark:border-slate-700 p-3.5 text-xs space-y-1.5 text-slate-700 dark:text-slate-300">
                  <div><strong>{(isTutor ? 'Tutor' : 'Student')} ID:</strong> <span className="font-mono font-bold">{pendingResult.tutorId || pendingResult.studentId}</span></div>
                  <div><strong>Name:</strong> {pendingResult.fullName || pendingResult.studentName}</div>
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-bold"><Smartphone className="w-3.5 h-3.5" /> {pendingResult.phoneStatus || 'Phone Number Matched'}</div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">Phone matching does not prove phone ownership. No SMS OTP is used. The admin verifies your identity and approves the account.</p>
                </div>
                <button onClick={() => { setPendingResult(null); setPassword(''); onModeChange('login'); }} className="w-full py-3 rounded-2xl tw-goldbtn bg-[#F5B800] hover:bg-[#FFD24D] text-white font-black text-sm cursor-pointer flex items-center justify-center gap-2">
                  <span>Go to Login</span><ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : mode === 'login' ? (
              <>
                {forgotOpen ? (
                  forgotStep === 'request' ? (
                  <form onSubmit={handleForgot} className="space-y-4">
                    <Notice tone="info">Enter your login ID or email. The admin gets a 6-digit code. Ask the admin for the code, then enter it here with your new password. The code is valid for 10 minutes. No SMS OTP is used.</Notice>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">{isTutor ? 'Tutor ID or Registered Email' : 'Student ID or Registered Email'}</label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#9A6B00] absolute left-3.5 top-3.5" />
                        <input value={identifier} onChange={(e) => setIdentifier(e.target.value)} required placeholder={isTutor ? 'TW-0001 or email' : 'HW01 or guardian email'} className={inputCls} autoCapitalize="none" spellCheck={false} />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">Note for admin (optional)</label>
                      <textarea value={forgotNote} onChange={(e) => setForgotNote(e.target.value)} rows={2} placeholder="Example: I forgot my password. Please contact my registered mobile number." className="w-full px-3.5 py-3 rounded-2xl bg-white dark:bg-slate-950 border-2 border-sky-100 dark:border-slate-700 text-sm focus:outline-none focus:border-[#F5B800] resize-none" />
                    </div>
                    <button type="submit" disabled={forgotBusy} className="w-full py-3 rounded-2xl tw-goldbtn bg-[#F5B800] hover:bg-[#FFD24D] text-white font-black text-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer">
                      {forgotBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}<span>Send Request to Admin</span>
                    </button>
                    <button type="button" onClick={() => setForgotOpen(false)} className="w-full py-2.5 rounded-2xl bg-sky-50 dark:bg-slate-800 text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-200 font-bold text-xs cursor-pointer">Back to Login</button>
                  </form>
                  ) : (
                  <form onSubmit={handleReset} className="space-y-4">
                    <Notice tone="info">Request sent for <strong>{identifier.trim()}</strong>. Ask the admin for the 6-digit code. The code is valid for 10 minutes. Then set your new password below.</Notice>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">6-Digit Code from Admin</label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-[#9A6B00] absolute left-3.5 top-3.5" />
                        <input value={resetCode} onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))} required inputMode="numeric" placeholder="Example: 482913" className={`${inputCls} font-mono font-bold tracking-[0.3em]`} autoComplete="one-time-code" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">New Password</label>
                      <div className="relative"><KeyRound className="w-4 h-4 text-[#9A6B00] absolute left-3.5 top-3.5" /><input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required placeholder="Min 8, letter + number" className={inputCls} autoComplete="new-password" /></div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">Confirm New Password</label>
                      <div className="relative"><KeyRound className="w-4 h-4 text-[#9A6B00] absolute left-3.5 top-3.5" /><input type="password" value={confirmNewPassword} onChange={(e) => setConfirmNewPassword(e.target.value)} required placeholder="Re-enter new password" className={inputCls} autoComplete="new-password" /></div>
                    </div>
                    <button type="submit" disabled={resetBusy} className="w-full py-3 rounded-2xl tw-goldbtn bg-[#F5B800] hover:bg-[#FFD24D] text-white font-black text-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer">
                      {resetBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}<span>Reset Password</span>
                    </button>
                    <button type="button" onClick={() => { setForgotOpen(false); setForgotStep('request'); setResetCode(''); setNewPassword(''); setConfirmNewPassword(''); setError(null); }} className="w-full py-2.5 rounded-2xl bg-sky-50 dark:bg-slate-800 text-[#0A0A0A] dark:text-[#FFD24D] dark:text-sky-200 font-bold text-xs cursor-pointer">Back to Login</button>
                  </form>
                  )
                ) : (
                  <form onSubmit={handleLogin} className="space-y-4">
                    {successMsg && <Notice tone="success">{successMsg}</Notice>}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">{isTutor ? 'Tutor ID or Registered Email' : 'Student ID or Registered Email'}</label>
                      <div className="relative">
                        {isTutor ? <GraduationCap className="w-4 h-4 text-[#9A6B00] absolute left-3.5 top-3.5" /> : <BookOpen className="w-4 h-4 text-[#9A6B00] absolute left-3.5 top-3.5" />}
                        <input value={identifier} onChange={(e) => setIdentifier(e.target.value)} required placeholder={isTutor ? 'TW-0001 or email' : 'HW01 or guardian email'} className={inputCls} autoCapitalize="none" spellCheck={false} autoComplete="username" />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">Password</label>
                        <button type="button" onClick={() => { setForgotOpen(true); setForgotStep('request'); setError(null); setSuccessMsg(null); }} className="text-[11px] font-bold text-[#9A6B00] hover:underline cursor-pointer">Forgot password?</button>
                      </div>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-[#9A6B00] absolute left-3.5 top-3.5" />
                        <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Enter your password" className={`${inputCls} !pr-11`} autoComplete="current-password" />
                        <button type="button" onClick={() => setShowPassword((s) => !s)} className="absolute right-3 top-3 p-1 text-slate-500 hover:text-[#9A6B00] cursor-pointer" aria-label={showPassword ? 'Hide password' : 'Show password'}>
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    <button type="submit" disabled={loading} className="w-full py-3.5 rounded-2xl tw-goldbtn bg-gradient-to-b from-[#FFD24D] to-[#F5B800] text-[#0A0A0A] font-black text-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer">
                      {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Lock className="w-4 h-4" />}<span>Login to {isTutor ? 'Tutor' : 'Student'} Portal</span>
                    </button>
                    <div className="text-center text-xs text-slate-600 dark:text-slate-300 pt-1">
                      New here?{' '}
                      <button type="button" onClick={() => onModeChange('register')} className="font-black text-[#9A6B00] hover:underline cursor-pointer">Create {isTutor ? 'Tutor' : 'Student'} Portal Account</button>
                    </div>
                    <div className="rounded-2xl bg-sky-50 dark:bg-slate-900 border border-sky-100 dark:border-slate-700 p-3 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed flex gap-2">
                      <AlertCircle className="w-4 h-4 text-[#9A6B00] shrink-0" />
                      <span>Only accounts approved by the admin can log in. Pending, rejected and suspended accounts are denied access by the server.</span>
                    </div>
                  </form>
                )}
              </>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">{isTutor ? 'Tutor ID (created by admin)' : 'Student ID / HW Tuition ID'}</label>
                  <div className="flex gap-2">
                    <div className="relative flex-1 min-w-0">
                      {isTutor ? <GraduationCap className="w-4 h-4 text-[#9A6B00] absolute left-3.5 top-3.5" /> : <BookOpen className="w-4 h-4 text-[#9A6B00] absolute left-3.5 top-3.5" />}
                      <input value={regId} onChange={(e) => { setRegId(e.target.value.toUpperCase()); setLookupName(''); setLookupCheckedId(''); }} required placeholder={isTutor ? 'TW-0001' : 'HW01'} className={`${inputCls} font-mono font-bold`} autoCapitalize="characters" spellCheck={false} />
                    </div>
                    <button type="button" onClick={handleLookup} disabled={lookupBusy || !regId.trim()} className="px-4 py-3 rounded-2xl tw-inkpill bg-[#0A0A0A] hover:bg-[#1D1508] text-white text-xs font-black disabled:opacity-50 cursor-pointer flex items-center gap-1.5 shrink-0">
                      {lookupBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}<span>Check ID</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {isTutor ? 'The admin must create your Tutor ID before you register.' : 'Only students created by the admin and marked eligible can register.'}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">{isTutor ? 'Full Name (from admin record)' : 'Student Name (from admin record)'}</label>
                  <input value={lookupName} readOnly placeholder="Click Check ID to load the name" className="w-full px-3.5 py-3 rounded-2xl bg-sky-50 dark:bg-slate-900 border-2 border-sky-100 dark:border-slate-700 text-sm font-bold text-[#1A1405] dark:text-sky-200 placeholder:text-slate-400 placeholder:font-normal" />
                  {lookupCheckedId && <div className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> ID found in admin records</div>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">{isTutor ? 'Registered Email' : 'Parent / Guardian Email'}</label>
                  <div className="relative"><Mail className="w-4 h-4 text-[#9A6B00] absolute left-3.5 top-3.5" /><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="name@example.com" className={inputCls} autoCapitalize="none" spellCheck={false} autoComplete="email" /></div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">{isTutor ? 'Registered Mobile Number' : 'Registered Parent / Guardian Mobile Number'}</label>
                  <div className="relative"><Phone className="w-4 h-4 text-[#9A6B00] absolute left-3.5 top-3.5" /><input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required placeholder="10-digit mobile number" className={inputCls} inputMode="numeric" autoComplete="tel" /></div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Must match the number saved by the admin. No SMS OTP is sent.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">Create Password</label>
                    <div className="relative"><KeyRound className="w-4 h-4 text-[#9A6B00] absolute left-3.5 top-3.5" /><input type={showRegPassword ? 'text' : 'password'} value={regPassword} onChange={(e) => setRegPassword(e.target.value)} required placeholder="Min 8, letter + number" className={`${inputCls} !pr-10`} autoComplete="new-password" />
                      <button type="button" onClick={() => setShowRegPassword((s) => !s)} className="absolute right-3 top-3 p-1 text-slate-500 hover:text-[#9A6B00] cursor-pointer" aria-label="Toggle password">{showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">Confirm Password</label>
                    <div className="relative"><KeyRound className="w-4 h-4 text-[#9A6B00] absolute left-3.5 top-3.5" /><input type={showRegPassword ? 'text' : 'password'} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required placeholder="Re-enter password" className={inputCls} autoComplete="new-password" /></div>
                  </div>
                </div>

                <Notice tone="info" className="!text-[11px]">
                  <strong>No SMS OTP.</strong> Your details are matched against admin records. A matched phone number is shown as <strong>“Phone Number Matched”</strong>, not “Phone Verified”. The admin must verify your identity and approve your account before login.
                </Notice>

                <button type="submit" disabled={loading} className="w-full py-3.5 rounded-2xl tw-goldbtn bg-gradient-to-b from-[#FFD24D] to-[#F5B800] text-[#0A0A0A] font-black text-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer">
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <UserCheck className="w-4 h-4" />}<span>Create Account & Send for Admin Approval</span>
                </button>
                <div className="text-center text-xs text-slate-600 dark:text-slate-300">
                  Already registered?{' '}
                  <button type="button" onClick={() => onModeChange('login')} className="font-black text-[#9A6B00] hover:underline cursor-pointer">Back to Login</button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
