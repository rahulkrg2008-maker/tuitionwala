// Authentication guards for Tutor/Student portal routes.
// Every request re-checks the account status in Supabase, so pending, rejected or
// suspended accounts lose access immediately even if they still hold a token.
import type { Request, Response, NextFunction } from 'express';
import { verifyPortalToken, type PortalRole } from '../services/portalAuth.ts';
import { getAccountById, type AnyAuth, type PortalAuth } from '../db/portalCore.ts';
import { resolveUser } from './auth.ts';

export interface PortalRequest extends Request {
  portal?: PortalAuth;
  anyAuth?: AnyAuth;
}

function bearer(req: Request): string {
  const h = req.headers.authorization;
  return h && h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}

export function requirePortalAuth(role?: PortalRole) {
  return async (req: PortalRequest, res: Response, next: NextFunction) => {
    try {
      const token = bearer(req);
      const payload = verifyPortalToken(token);
      if (!payload) return res.status(401).json({ error: 'Your session is invalid or expired. Please log in again.' });
      if (role && payload.role !== role) return res.status(403).json({ error: 'You are not allowed to access this portal area.' });
      const account = await getAccountById(payload.sub);
      if (!account || account.role !== payload.role || account.linked_id !== payload.linkedId) {
        return res.status(401).json({ error: 'Your session is no longer valid. Please log in again.' });
      }
      if (account.status !== 'APPROVED') {
        return res.status(403).json({ error: `Access denied. Account status: ${account.status}. Contact the admin.` });
      }
      req.portal = { accountId: account.id, role: account.role as PortalRole, linkedId: account.linked_id };
      return next();
    } catch (err) {
      console.error('Portal auth check failed:', err);
      return res.status(503).json({ error: 'Authentication service is unavailable. Please try again.' });
    }
  };
}

/** Accepts either a valid admin session token or an approved tutor/student portal token. */
export const requireAnyAuth = async (req: PortalRequest, res: Response, next: NextFunction) => {
  try {
    const token = bearer(req);
    if (!token) return res.status(401).json({ error: 'Authentication is required.' });
    const admin = await resolveUser(req);
    if (admin && admin.role === 'admin') {
      req.anyAuth = { kind: 'ADMIN', linkedId: admin.email || 'admin', name: admin.name, email: admin.email };
      return next();
    }
    const payload = verifyPortalToken(token);
    if (!payload) return res.status(401).json({ error: 'Your session is invalid or expired. Please log in again.' });
    const account = await getAccountById(payload.sub);
    if (!account || account.role !== payload.role || account.linked_id !== payload.linkedId) {
      return res.status(401).json({ error: 'Your session is no longer valid. Please log in again.' });
    }
    if (account.status !== 'APPROVED') return res.status(403).json({ error: `Access denied. Account status: ${account.status}.` });
    req.portal = { accountId: account.id, role: account.role as PortalRole, linkedId: account.linked_id };
    req.anyAuth = { kind: account.role as PortalRole, linkedId: account.linked_id, accountId: account.id };
    return next();
  } catch (err) {
    console.error('Portal auth check failed:', err);
    return res.status(503).json({ error: 'Authentication service is unavailable. Please try again.' });
  }
};
