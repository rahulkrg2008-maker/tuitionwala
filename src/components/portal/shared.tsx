import React, { useEffect, useState } from 'react';
import {
  Menu, X, LogOut, Globe, Home, ShieldCheck, CheckCircle2, Loader2, ImageOff, Download, ZoomIn, AlertCircle, RefreshCw,
} from 'lucide-react';
import { LOGO_IMG } from '../../assets/images';
import { fetchProtectedBlob, downloadProtectedFile, type PortalClientRole } from '../../services/portalApi';

export interface ShellNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export function useProtectedImage(role: PortalClientRole, fileId: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    setUrl(null);
    setFailed(false);
    if (!fileId) return;
    setLoading(true);
    fetchProtectedBlob(role, fileId)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => !cancelled && setFailed(true))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [role, fileId]);

  return { url, failed, loading };
}

export const ProtectedImage: React.FC<{
  role: PortalClientRole;
  fileId: string;
  alt: string;
  className?: string;
  onClick?: () => void;
}> = ({ role, fileId, alt, className, onClick }) => {
  const { url, failed, loading } = useProtectedImage(role, fileId);
  if (failed) {
    return (
      <div className="w-full h-40 rounded-xl bg-slate-100 dark:bg-slate-800 flex flex-col items-center justify-center text-xs text-slate-500 gap-1">
        <ImageOff className="w-5 h-5" />
        <span>Could not load image</span>
      </div>
    );
  }
  if (loading || !url) {
    return (
      <div className="w-full h-40 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs text-slate-500 gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading photo…
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={alt}
      onClick={onClick}
      className={className || 'w-full max-h-64 object-contain rounded-xl bg-slate-50 dark:bg-slate-900 border border-sky-100 dark:border-slate-700 cursor-zoom-in'}
    />
  );
};

export const PortalShell: React.FC<{
  badge: string;
  title: string;
  subtitle?: string;
  userName: string;
  userMeta?: string;
  avatarUrl?: string;
  navItems: ShellNavItem[];
  activeTab: string;
  onTab: (id: string) => void;
  onLogout: () => void;
  onPublicHome: () => void;
  onRefresh?: () => void;
  children: React.ReactNode;
}> = ({ badge, title, subtitle, userName, userMeta, avatarUrl, navItems, activeTab, onTab, onLogout, onPublicHome, onRefresh, children }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  return (
    <div className="tw-panel min-h-screen text-slate-900 dark:text-slate-100 flex flex-col font-sans">
      <header className="tw-panel-top sticky top-0 z-40 px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-white border border-sky-200 flex items-center justify-center p-1 shadow-md shrink-0 overflow-hidden">
            <img src={LOGO_IMG} alt="Tuition Wallah Logo" className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-black text-sm sm:text-base text-white tracking-tight truncate">Tuition Wallah</span>
              <span className="px-2 py-0.5 rounded-full bg-[#F5B800] text-[#0A0A0A] text-[10px] font-black border border-[#F5B800]">{badge}</span>
            </div>
            <p className="text-[11px] text-sky-100 truncate">{title}{subtitle ? ` • ${subtitle}` : ''}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="p-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/30 cursor-pointer shrink-0"
            aria-label={menuOpen ? 'Close portal menu' : 'Open portal menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          {onRefresh && (
            <button onClick={onRefresh} title="Refresh data" className="p-2.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white border border-white/30 cursor-pointer">
              <RefreshCw className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={onPublicHome}
            className="px-3 py-2 bg-white hover:bg-sky-50 text-slate-900 rounded-2xl text-xs font-black hidden sm:flex items-center gap-1.5 cursor-pointer border border-sky-200"
            title="Open public website"
          >
            <Globe className="w-3.5 h-3.5 text-[#9A6B00]" />
            <span>Website</span>
          </button>
          <button onClick={onLogout} className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 rounded-2xl text-xs font-black flex items-center gap-1.5 cursor-pointer border border-red-200" title="Log out">
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col">
        {menuOpen && <div className="fixed inset-0 bg-slate-900/40 z-40" onClick={() => setMenuOpen(false)} />}
        <aside className={`tw-panel-side fixed top-0 left-0 bottom-0 z-50 w-72 max-w-[86vw] overflow-y-auto text-white rounded-r-[28px] shadow-2xl p-4 transition-transform duration-200 ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <button onClick={() => setMenuOpen(false)} className="absolute top-3 right-3 p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/30 cursor-pointer" aria-label="Close portal menu"><X className="w-5 h-5" /></button>
          <div className="flex items-center gap-3 px-2 pt-2 pb-4 pr-10 border-b border-white/15 mb-4">
            <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center overflow-hidden shrink-0">
              {avatarUrl && !avatarFailed ? (
                <img src={avatarUrl} alt={userName} className="w-full h-full object-cover" onError={() => setAvatarFailed(true)} />
              ) : (
                <span className="font-black text-white text-base">{(userName || 'U').slice(0, 1).toUpperCase()}</span>
              )}
            </div>
            <div className="min-w-0">
              <div className="font-black text-sm text-white truncate">{userName}</div>
              <div className="text-[11px] text-sky-200 truncate">{userMeta}</div>
            </div>
          </div>
          <div className="text-[11px] font-black text-sky-200 uppercase tracking-wider px-3 mb-2">Portal Navigation</div>
          <div className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const IconComp = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => { onTab(item.id); setMenuOpen(false); }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer border-2 ${
                    isActive ? 'bg-[#F5B800]/15 text-[#FFD24D] border-[#F5B800]/50' : 'border-transparent text-sky-100 hover:bg-[#F5B800]/10'
                  }`}
                >
                  <span className="flex items-center gap-2.5"><IconComp className={`w-4 h-4 ${isActive ? 'text-[#FFD24D]' : 'text-sky-200'}`} /><span>{item.label}</span></span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${isActive ? 'bg-[#F5B800] text-[#0A0A0A] border-[#F5B800]' : 'bg-amber-100 text-amber-900 border-amber-400'}`}>{item.badge}</span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="pt-5 mt-5 border-t border-white/20 text-[11px] text-sky-100 space-y-2">
            <div className="font-black text-white flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-emerald-300" /><span>Secure Portal</span></div>
            <p className="leading-relaxed">Your session is checked by the server on every request. Account approval and status are controlled by the admin.</p>
          </div>
        </aside>
        <main className="flex-1 w-full p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">{children}</main>
      </div>
    </div>
  );
};

export const SectionHeader: React.FC<{ title: string; subtitle?: string; icon?: React.ComponentType<{ className?: string }>; actions?: React.ReactNode }> = ({ title, subtitle, icon: Icon, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
    <div>
      <h2 className="tw-display text-2xl sm:text-3xl font-extrabold text-[#0A0A0A] dark:text-white flex items-center gap-2.5">
        {Icon && <Icon className="w-5 h-5 text-[#B07800] dark:text-[#FFD24D] shrink-0" />}
        <span>{title}</span>
      </h2>
      {subtitle && <p className="text-xs sm:text-sm text-[#6B5A33] dark:text-[#BFAE7E] mt-1.5 max-w-2xl leading-relaxed">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const StatCard: React.FC<{ label: string; value: React.ReactNode; hint?: string; icon?: React.ComponentType<{ className?: string }>; tone?: 'sky' | 'emerald' | 'amber' | 'indigo' | 'rose' | 'slate' }> = ({ label, value, hint, icon: Icon, tone = 'sky' }) => {
  const tones: Record<string, string> = {
    sky: 'text-[#B07800] dark:text-[#FFD24D]',
    emerald: 'text-emerald-600 dark:text-emerald-300',
    amber: 'text-amber-600 dark:text-amber-300',
    indigo: 'text-[#8A5D00] dark:text-[#FFD24D]',
    rose: 'text-rose-600 dark:text-rose-300',
    slate: 'text-slate-500 dark:text-slate-300',
  };
  return (
    <div className="rounded-3xl border border-[#1A1405]/10 dark:border-[#F5B800]/22 bg-white/90 dark:bg-[#17130B]/90 p-4 sm:p-5 shadow-[0_22px_46px_-30px_rgba(26,20,5,.45)]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] text-[#6B5A33] dark:text-[#BFAE7E]">{label}</span>
        {Icon && <Icon className={`w-4 h-4 shrink-0 ${tones[tone]}`} />}
      </div>
      <div className="tw-display text-2xl sm:text-3xl font-extrabold mt-2 text-[#0A0A0A] dark:text-white">{value}</div>
      {hint && <div className="text-[11px] text-[#6B5A33] dark:text-[#BFAE7E] mt-1">{hint}</div>}
    </div>
  );
};

export const Notice: React.FC<{ tone?: 'info' | 'success' | 'warning' | 'error'; children: React.ReactNode; className?: string }> = ({ tone = 'info', children, className = '' }) => {
  const tones: Record<string, string> = {
    info: 'bg-sky-50 border-sky-200 text-sky-900 dark:bg-sky-950/50 dark:border-sky-700 dark:text-sky-200',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-700 dark:text-emerald-200',
    warning: 'bg-amber-50 border-amber-300 text-amber-950 dark:bg-amber-950/50 dark:border-amber-700 dark:text-amber-200',
    error: 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/50 dark:border-rose-700 dark:text-rose-200',
  };
  const Icon = tone === 'success' ? CheckCircle2 : AlertCircle;
  return <div className={`rounded-2xl border p-3 text-xs flex items-start gap-2.5 ${tones[tone]} ${className}`}><Icon className="w-4 h-4 shrink-0 mt-0.5" /><div className="leading-relaxed min-w-0">{children}</div></div>;
};

export const LoadingBlock: React.FC<{ label?: string }> = ({ label = 'Loading…' }) => (
  <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-600 dark:text-slate-300"><Loader2 className="w-5 h-5 animate-spin text-[#9A6B00]" /><span>{label}</span></div>
);

export const EmptyState: React.FC<{ title: string; hint?: string; icon?: React.ComponentType<{ className?: string }> }> = ({ title, hint, icon: Icon }) => (
  <div className="rounded-3xl border-2 border-dashed border-sky-200 dark:border-slate-700 p-10 text-center bg-white/60 dark:bg-slate-900/40">
    {Icon && <Icon className="w-8 h-8 text-sky-400 mx-auto mb-2" />}
    <div className="font-bold text-slate-700 dark:text-slate-200 text-sm">{title}</div>
    {hint && <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{hint}</div>}
  </div>
);

export const PhotoViewerModal: React.FC<{
  open: boolean;
  onClose: () => void;
  role: PortalClientRole;
  fileId: string | null;
  title: string;
  fileName?: string;
  onDownload?: () => void;
}> = ({ open, onClose, role, fileId, title, fileName, onDownload }) => {
  const [zoom, setZoom] = useState(1);
  useEffect(() => { if (open) setZoom(1); }, [open, fileId]);
  if (!open || !fileId) return null;
  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/85 p-3 sm:p-6 flex items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-5xl max-h-full bg-white dark:bg-slate-900 rounded-3xl border border-sky-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="tw-panel-top flex items-center justify-between gap-3 px-4 sm:px-6 py-3 text-white">
          <div className="font-black text-sm sm:text-base truncate">{title}</div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={() => setZoom((z) => Math.min(3, Math.round((z + 0.25) * 100) / 100))} className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center gap-1 cursor-pointer"><ZoomIn className="w-3.5 h-3.5" /> Zoom {Math.round(zoom * 100)}%</button>
            <button onClick={() => setZoom(1)} className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer">Reset</button>
            {onDownload && <button onClick={onDownload} className="px-3 py-1.5 rounded-xl bg-white text-[#1A1405] hover:bg-sky-50 text-xs font-black flex items-center gap-1 cursor-pointer"><Download className="w-3.5 h-3.5" /> Download</button>}
            <button onClick={onClose} className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer" aria-label="Close photo"><X className="w-5 h-5" /></button>
          </div>
        </div>
        <div className="flex-1 overflow-auto bg-slate-100 dark:bg-slate-950 p-4 sm:p-6 flex items-start justify-center">
          <div style={{ transform: `scale(${zoom})`, transformOrigin: 'top center', transition: 'transform 120ms ease' }} className="max-w-full">
            <ProtectedImage role={role} fileId={fileId} alt={title} className="max-w-full rounded-xl shadow-lg bg-white cursor-zoom-in" onClick={() => setZoom((z) => (z >= 2 ? 1 : z + 0.5))} />
          </div>
        </div>
        {fileName && <div className="px-4 py-2 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-700 truncate">File: {fileName}</div>}
      </div>
    </div>
  );
};

export const DownloadFileButton: React.FC<{ role: PortalClientRole; fileId: string; fileName: string; label?: string; className?: string }> = ({ role, fileId, fileName, label = 'Open attachment', className }) => {
  const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true);
    try { await downloadProtectedFile(role, fileId, fileName); } catch (err: any) { alert(err?.message || 'Could not download the file.'); }
    setBusy(false);
  };
  return (
    <button type="button" onClick={open} disabled={busy} className={className || 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0A0A0A] dark:text-[#FFD24D] dark:bg-sky-950/60 dark:text-sky-300 border border-sky-200 dark:border-sky-700 text-xs font-bold cursor-pointer disabled:opacity-50'}>
      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />} {label}
    </button>
  );
};
