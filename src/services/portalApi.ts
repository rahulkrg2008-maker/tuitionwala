// Browser-side helper for the Tutor/Student portals and the new admin sections.
// Only opaque session tokens are kept in sessionStorage; all authorization is enforced by the API.
import { StorageService } from './storageService';

export type PortalClientRole = 'TUTOR' | 'STUDENT' | 'ADMIN';

const TOKEN_KEYS: Record<'TUTOR' | 'STUDENT', string> = {
  TUTOR: 'rht_tutor_portal_token',
  STUDENT: 'rht_student_portal_token',
};

export class PortalApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const portalSession = {
  getToken(role: 'TUTOR' | 'STUDENT'): string {
    if (typeof window === 'undefined') return '';
    return sessionStorage.getItem(TOKEN_KEYS[role]) || '';
  },
  setToken(role: 'TUTOR' | 'STUDENT', token: string): void {
    sessionStorage.setItem(TOKEN_KEYS[role], token);
  },
  clear(role: 'TUTOR' | 'STUDENT'): void {
    sessionStorage.removeItem(TOKEN_KEYS[role]);
  },
};

function authHeaders(role: PortalClientRole): Record<string, string> {
  if (role === 'ADMIN') return StorageService.getAuthHeaders();
  const token = portalSession.getToken(role);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function portalFetch<T = any>(
  path: string,
  opts: { role: PortalClientRole; method?: string; body?: any },
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: opts.method || 'GET',
      headers: {
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...authHeaders(opts.role),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new PortalApiError(0, 'Cannot reach the server. Check your internet connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && opts.role !== 'ADMIN') portalSession.clear(opts.role as 'TUTOR' | 'STUDENT');
    throw new PortalApiError(res.status, data?.error || `Request failed (HTTP ${res.status}).`);
  }
  return data as T;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

/** Downscale photos in the browser so uploads stay small and fast on mobile data. */
export async function prepareUploadDataUrl(file: File, opts: { imagesOnly?: boolean; pdfMaxMB?: number } = {}): Promise<string> {
  const isPdf = file.type === 'application/pdf';
  if (isPdf) {
    if (opts.imagesOnly) throw new Error('Please choose a JPG, PNG or WEBP image.');
    if (file.size > (opts.pdfMaxMB || 3) * 1024 * 1024) throw new Error(`PDF is too large. Keep it under ${opts.pdfMaxMB || 3} MB.`);
    return readAsDataUrl(file);
  }
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
    throw new Error(opts.imagesOnly ? 'Only JPG, PNG or WEBP images are accepted.' : 'Only JPG, PNG, WEBP images or PDF files are accepted.');
  }
  if (file.size > 15 * 1024 * 1024) throw new Error('Image is too large. Choose one under 15 MB.');
  const dataUrl = await readAsDataUrl(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('Could not read this image. Try another photo.'));
    i.src = dataUrl;
  });
  const maxDim = 1800;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

export async function uploadPortalFile(
  role: 'TUTOR' | 'STUDENT',
  purpose: string,
  file: File,
): Promise<{ id: string; original_name: string; mime_type: string; size_bytes: number; purpose: string; previewUrl?: string }> {
  const imagesOnly = purpose === 'report_page_1' || purpose === 'report_page_2';
  const fileData = await prepareUploadDataUrl(file, { imagesOnly });
  const data = await portalFetch<any>('/api/portal/files', {
    role,
    method: 'POST',
    body: { purpose, fileName: file.name || 'upload', fileData },
  });
  return { ...data, previewUrl: fileData };
}

export async function fetchProtectedBlob(role: PortalClientRole, fileId: string, download = false): Promise<Blob> {
  let res: Response;
  try {
    res = await fetch(`/api/portal/files/${encodeURIComponent(fileId)}${download ? '?download=1' : ''}`, {
      headers: authHeaders(role),
    });
  } catch {
    throw new PortalApiError(0, 'Cannot reach the server to load this file.');
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    if (res.status === 401 && role !== 'ADMIN') portalSession.clear(role as 'TUTOR' | 'STUDENT');
    throw new PortalApiError(res.status, data?.error || 'You are not authorized to open this file.');
  }
  return res.blob();
}

export async function downloadProtectedFile(role: PortalClientRole, fileId: string, fallbackName: string): Promise<void> {
  const blob = await fetchProtectedBlob(role, fileId, true);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function downloadReportPdf(role: PortalClientRole, reportId: string, filename: string): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`/api/portal/monthly-reports/${encodeURIComponent(reportId)}/pdf`, { headers: authHeaders(role) });
  } catch {
    throw new PortalApiError(0, 'Cannot reach the server to generate the PDF.');
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    if (res.status === 401 && role !== 'ADMIN') portalSession.clear(role as 'TUTOR' | 'STUDENT');
    throw new PortalApiError(res.status, data?.error || 'Could not generate the PDF report.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function formatINR(value: unknown): string {
  const n = Number(value || 0);
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function formatDateIN(value: unknown): string {
  const s = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return s || '—';
  const date = new Date(`${s.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return s;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTimeIN(value: unknown): string {
  if (!value) return '—';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function currentIstPeriod(): { month: number; year: number; date: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
  return { month: parseInt(get('month'), 10), year: parseInt(get('year'), 10), date: `${get('year')}-${get('month')}-${get('day')}` };
}

export function statusLabel(status: string): string {
  return String(status || '').replace(/_/g, ' ');
}

export function reportStatusClass(status: string): string {
  switch (status) {
    case 'APPROVED': return 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700';
    case 'SUBMITTED': return 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-700';
    case 'UNDER_REVIEW': return 'bg-indigo-100 text-indigo-800 border-indigo-300 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-700';
    case 'CORRECTION_REQUIRED': return 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700';
    case 'REJECTED': return 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700';
    default: return 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600';
  }
}
