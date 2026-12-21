// Server-only password hashing and portal session tokens.
// Uses Node's built-in scrypt, so no extra native dependency is needed on Vercel.
import crypto from 'crypto';
import { getSessionSecret } from '../middleware/auth.ts';

export type PortalRole = 'TUTOR' | 'STUDENT';
export type AccountStatus = 'PENDING_ADMIN_APPROVAL' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export interface PortalTokenPayload {
  sub: string; // portal_accounts.id
  role: PortalRole;
  linkedId: string;
  exp: number;
}

const PORTAL_TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const SCRYPT_KEYLEN = 64;

export function validatePasswordPolicy(password: unknown): string {
  const p = typeof password === 'string' ? password : '';
  if (p.length < 8) throw new Error('Password must be at least 8 characters long.');
  if (p.length > 128) throw new Error('Password is too long.');
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) throw new Error('Password must contain at least one letter and one number.');
  return p;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const parts = String(stored || '').split('$');
    if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
    const salt = Buffer.from(parts[1], 'hex');
    const expected = Buffer.from(parts[2], 'hex');
    const actual = crypto.scryptSync(password, salt, expected.length, { N: 16384, r: 8, p: 1 });
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

function sign(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

export function createPortalToken(input: { accountId: string; role: PortalRole; linkedId: string }): string {
  const secret = getSessionSecret();
  if (!secret) throw new Error('SESSION_SECRET is not configured');
  const payload = Buffer.from(JSON.stringify({
    sub: input.accountId,
    role: input.role,
    linkedId: input.linkedId,
    exp: Date.now() + PORTAL_TOKEN_TTL_MS,
  })).toString('base64url');
  return `rhtp1.${payload}.${sign(payload, secret)}`;
}

export function verifyPortalToken(token: string): PortalTokenPayload | null {
  const secret = getSessionSecret();
  if (!secret) return null;
  const parts = String(token || '').split('.');
  if (parts.length !== 3 || parts[0] !== 'rhtp1') return null;
  const [, payload, sig] = parts;
  const expected = sign(payload, secret);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.sub || !data.role || !data.linkedId || !data.exp || data.exp < Date.now()) return null;
    if (data.role !== 'TUTOR' && data.role !== 'STUDENT') return null;
    return data as PortalTokenPayload;
  } catch {
    return null;
  }
}
