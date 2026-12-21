// Server-only data layer for the Tutor Portal, Student Portal and admin management.
// Every function here is called from Express routes after authentication/authorization.
import crypto from 'crypto';
import { getSupabaseServerClient, validateUploadData } from '../services/serverStorage.ts';
import {
  hashPassword,
  verifyPassword,
  validatePasswordPolicy,
  type PortalRole,
  type AccountStatus,
} from '../services/portalAuth.ts';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface PortalAuth {
  accountId: string;
  role: PortalRole;
  linkedId: string;
}

export type AnyAuth =
  | { kind: 'ADMIN'; linkedId: string; name?: string; email?: string }
  | { kind: 'TUTOR' | 'STUDENT'; linkedId: string; accountId: string };

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function db() {
  const client = getSupabaseServerClient();
  if (!client) throw new HttpError(503, 'Supabase is not configured on the server. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
  return client;
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** Current date/time in India Standard Time, independent of the server timezone. */
export function istNow(): { date: string; time: string; year: number; month: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
  const year = parseInt(get('year'), 10);
  const month = parseInt(get('month'), 10);
  const day = get('day');
  const hour = get('hour') === '24' ? '00' : get('hour');
  return { date: `${get('year')}-${get('month')}-${day}`, time: `${hour}:${get('minute')}`, year, month };
}

export function monthRange(year: number, month: number): { start: string; end: string } {
  const start = `${year}-${String(month).padStart(2, '0')}-01`;
  const ny = month === 12 ? year + 1 : year;
  const nm = month === 12 ? 1 : month + 1;
  const end = `${ny}-${String(nm).padStart(2, '0')}-01`;
  return { start, end };
}

export function text(value: unknown, max: number, field: string, required = false): string {
  const s = typeof value === 'string' ? value.trim() : value == null ? '' : String(value).trim();
  if (required && !s) throw new HttpError(400, `${field} is required.`);
  if (s.length > max) throw new HttpError(400, `${field} is too long (max ${max} characters).`);
  return s;
}

export function optionalDate(value: unknown, field: string): string | null {
  const s = text(value, 10, field);
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(new Date(`${s}T00:00:00Z`).getTime())) {
    throw new HttpError(400, `${field} must be a valid date (YYYY-MM-DD).`);
  }
  return s;
}

export function normalEmail(value: unknown, field = 'Email'): string {
  const s = text(value, 160, field, true).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) throw new HttpError(400, `${field} is not valid.`);
  return s;
}

export function last10(value: unknown): string {
  const d = String(value ?? '').replace(/\D/g, '');
  return d.length > 10 ? d.slice(-10) : d;
}

export function normalPhone(value: unknown, field = 'Mobile number'): string {
  let d = String(value ?? '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 13 && d.startsWith('091')) d = d.slice(3);
  if (!/^[6-9]\d{9}$/.test(d)) throw new HttpError(400, `${field} must be a valid 10-digit Indian mobile number.`);
  return d;
}

export function normalId(value: unknown, field = 'ID'): string {
  return text(value, 40, field, true).toUpperCase();
}

export function parsePeriod(body: any): { month: number; year: number } {
  const month = Number(body?.month);
  const year = Number(body?.year);
  if (!Number.isInteger(month) || month < 1 || month > 12) throw new HttpError(400, 'Month must be between 1 and 12.');
  if (!Number.isInteger(year) || year < 2020 || year > 2100) throw new HttpError(400, 'Year is not valid.');
  return { month, year };
}

export function isUniqueViolation(error: any): boolean {
  return error?.code === '23505' || String(error?.message || '').toLowerCase().includes('duplicate key');
}

export async function audit(
  actorRole: string,
  actorId: string | undefined | null,
  action: string,
  entityType: string,
  entityId: string,
  details?: any,
  ip?: string,
): Promise<void> {
  try {
    await db().from('audit_logs').insert({
      actor_role: actorRole,
      actor_id: actorId || null,
      action,
      entity_type: entityType,
      entity_id: entityId,
      details: details || null,
      ip: ip || null,
    });
  } catch (err) {
    console.warn('audit log failed:', (err as any)?.message || err);
  }
}

export async function notify(
  userRole: 'ADMIN' | 'TUTOR' | 'STUDENT',
  userId: string,
  title: string,
  body?: string,
  link?: string,
): Promise<void> {
  try {
    await db().from('notifications').insert({
      user_role: userRole,
      user_id: userId,
      title,
      body: body || null,
      link: link || null,
    });
  } catch (err) {
    console.warn('notification failed:', (err as any)?.message || err);
  }
}

// ======================================================
// REGISTRATION, LOOKUP & LOGIN
// ======================================================

export async function lookupTutorPublic(tutorIdInput: unknown) {
  const tutorId = normalId(tutorIdInput, 'Tutor ID');
  const { data, error } = await db().from('tutors').select('id, full_name, status, is_hidden').eq('id', tutorId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!data || data.is_hidden) throw new HttpError(404, 'Tutor ID was not found in the admin records.');
  if (String(data.status || '').toLowerCase() === 'rejected') throw new HttpError(403, 'This Tutor ID is not eligible for portal registration.');
  return { tutorId: data.id, fullName: data.full_name || 'Tutor' };
}

export async function lookupStudentPublic(studentIdInput: unknown) {
  const studentId = normalId(studentIdInput, 'Student ID');
  const { data, error } = await db().from('student_profiles').select('id, student_name, enrolled, classes_started, portal_registration_enabled, status').eq('id', studentId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!data) throw new HttpError(404, 'This Student ID is not present in the official student database.');
  if (data.status !== 'ACTIVE') throw new HttpError(403, 'This student account is suspended. Please contact the admin.');
  if (!data.enrolled || !data.classes_started || !data.portal_registration_enabled) {
    throw new HttpError(403, 'This Student ID is not yet eligible for portal registration. The admin must confirm enrolment, classes started, and portal registration.');
  }
  return { studentId: data.id, studentName: data.student_name };
}

async function assertNoExistingAccount(role: PortalRole, linkedId: string, email: string) {
  const client = db();
  const { data: byId } = await client.from('portal_accounts').select('id').eq('role', role).eq('linked_id', linkedId).maybeSingle();
  if (byId) throw new HttpError(409, `A portal account already exists for this ${role === 'TUTOR' ? 'Tutor' : 'Student'} ID. Please log in or use Forgot Password.`);
  const { data: byEmail } = await client.from('portal_accounts').select('id').eq('role', role).ilike('email', email).maybeSingle();
  if (byEmail) throw new HttpError(409, 'This email is already linked to another portal account.');
}

export async function registerTutorAccount(body: any) {
  const tutorId = normalId(body?.tutorId, 'Tutor ID');
  const email = normalEmail(body?.email, 'Registered email');
  const phone = normalPhone(body?.phone, 'Registered mobile number');
  const password = validatePasswordPolicy(body?.password);
  if (body?.confirmPassword !== undefined && body.confirmPassword !== password) throw new HttpError(400, 'Password and Confirm Password do not match.');

  const client = db();
  const { data: tutor, error } = await client.from('tutors').select('*').eq('id', tutorId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!tutor || tutor.is_hidden) throw new HttpError(404, 'Tutor ID was not found in the admin records.');
  const status = String(tutor.status || '').toLowerCase();
  if (status === 'rejected') throw new HttpError(403, 'This Tutor ID is not eligible for portal registration.');
  if (status === 'inactive') throw new HttpError(403, 'This Tutor ID is inactive. Contact the admin.');
  if (String(tutor.email || '').trim().toLowerCase() !== email) throw new HttpError(400, 'The email does not match the registered email for this Tutor ID.');
  if (last10(tutor.phone) !== phone) throw new HttpError(400, 'The mobile number does not match the registered mobile number for this Tutor ID.');

  await assertNoExistingAccount('TUTOR', tutorId, email);
  const insert = {
    role: 'TUTOR',
    linked_id: tutorId,
    email,
    phone,
    password_hash: hashPassword(password),
    status: 'PENDING_ADMIN_APPROVAL',
  };
  const { data: account, error: insErr } = await client.from('portal_accounts').insert(insert).select('id, role, linked_id, email, status').single();
  if (insErr) {
    if (isUniqueViolation(insErr)) throw new HttpError(409, 'A registration already exists for this Tutor ID or email.');
    throw new HttpError(500, insErr.message);
  }
  await notify('ADMIN', 'admin', 'New tutor registration pending approval', `${tutor.full_name || tutorId} (${tutorId}) created a portal account.`);
  await audit('TUTOR', tutorId, 'TUTOR_REGISTERED', 'portal_accounts', account.id, { phoneMatched: true });
  return {
    accountId: account.id,
    status: account.status,
    tutorId,
    fullName: tutor.full_name || 'Tutor',
    phoneStatus: 'Phone Number Matched',
    message: 'Registration received. Your account is PENDING_ADMIN_APPROVAL.',
  };
}

export async function registerStudentAccount(body: any) {
  const studentId = normalId(body?.studentId, 'Student ID / HW Tuition ID');
  const email = normalEmail(body?.email, 'Parent/Guardian email');
  const phone = normalPhone(body?.phone, 'Registered parent/guardian mobile number');
  const password = validatePasswordPolicy(body?.password);
  if (body?.confirmPassword !== undefined && body.confirmPassword !== password) throw new HttpError(400, 'Password and Confirm Password do not match.');

  const client = db();
  const { data: profile, error } = await client.from('student_profiles').select('*').eq('id', studentId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!profile) throw new HttpError(404, 'This Student ID is not present in the official student database.');
  if (profile.status !== 'ACTIVE') throw new HttpError(403, 'This student account is suspended. Please contact the admin.');
  if (!profile.enrolled || !profile.classes_started || !profile.portal_registration_enabled) {
    throw new HttpError(403, 'This Student ID is not yet eligible for portal registration. The admin must confirm enrolment, classes started, and portal registration.');
  }
  if (String(profile.guardian_email || '').trim().toLowerCase() !== email) throw new HttpError(400, 'The email does not match the registered parent/guardian email for this Student ID.');
  if (last10(profile.guardian_mobile) !== phone) throw new HttpError(400, 'The mobile number does not match the registered parent/guardian mobile number for this Student ID.');

  await assertNoExistingAccount('STUDENT', studentId, email);
  const insert = {
    role: 'STUDENT',
    linked_id: studentId,
    email,
    phone,
    password_hash: hashPassword(password),
    status: 'PENDING_ADMIN_APPROVAL',
  };
  const { data: account, error: insErr } = await client.from('portal_accounts').insert(insert).select('id, role, linked_id, email, status').single();
  if (insErr) {
    if (isUniqueViolation(insErr)) throw new HttpError(409, 'A registration already exists for this Student ID or email.');
    throw new HttpError(500, insErr.message);
  }
  await notify('ADMIN', 'admin', 'New student registration pending approval', `${profile.student_name} (${studentId}) created a portal account.`);
  await audit('STUDENT', studentId, 'STUDENT_REGISTERED', 'portal_accounts', account.id, { phoneMatched: true });
  return {
    accountId: account.id,
    status: account.status,
    studentId,
    studentName: profile.student_name,
    phoneStatus: 'Phone Number Matched',
    message: 'Registration received. Your account is PENDING_ADMIN_APPROVAL.',
  };
}

export async function loginPortal(roleInput: unknown, identifierInput: unknown, passwordInput: unknown) {
  const role = String(roleInput || '').toUpperCase();
  if (role !== 'TUTOR' && role !== 'STUDENT') throw new HttpError(400, 'Invalid portal role.');
  const identifier = text(identifierInput, 160, role === 'TUTOR' ? 'Tutor ID or email' : 'Student ID or email', true);
  const password = typeof passwordInput === 'string' ? passwordInput : '';
  if (!password) throw new HttpError(400, 'Password is required.');

  const client = db();
  let account: any = null;

  const idCandidate = identifier.toUpperCase();
  const { data: byId, error: e1 } = await client.from('portal_accounts').select('*').eq('role', role).eq('linked_id', idCandidate).maybeSingle();
  if (e1) throw new HttpError(500, e1.message);
  account = byId;
  if (!account) {
    const { data: byEmail, error: e2 } = await client.from('portal_accounts').select('*').eq('role', role).ilike('email', identifier.toLowerCase()).maybeSingle();
    if (e2) throw new HttpError(500, e2.message);
    account = byEmail;
  }
  if (!account) throw new HttpError(401, 'Invalid login ID or password.');

  if (account.locked_until && new Date(account.locked_until).getTime() > Date.now()) {
    const mins = Math.ceil((new Date(account.locked_until).getTime() - Date.now()) / 60000);
    throw new HttpError(429, `Too many failed login attempts. Try again in ${mins} minute(s).`);
  }

  const ok = verifyPassword(password, account.password_hash);
  if (!ok) {
    const attempts = Number(account.failed_login_attempts || 0) + 1;
    const lock = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;
    await client.from('portal_accounts').update({ failed_login_attempts: attempts, locked_until: lock, updated_at: nowIso() }).eq('id', account.id);
    if (lock) throw new HttpError(429, 'Too many failed login attempts. Login is locked for 15 minutes.');
    throw new HttpError(401, `Invalid login ID or password. ${Math.max(0, 5 - attempts)} attempt(s) remaining.`);
  }

  const status = account.status as AccountStatus;
  if (status !== 'APPROVED') {
    await client.from('portal_accounts').update({ failed_login_attempts: 0, locked_until: null, updated_at: nowIso() }).eq('id', account.id);
    if (status === 'PENDING_ADMIN_APPROVAL') throw new HttpError(403, 'Login denied. Your account is pending admin approval.');
    if (status === 'REJECTED') throw new HttpError(403, 'Login denied. Your registration was rejected. Please contact the admin.');
    throw new HttpError(403, 'Login denied. Your account is suspended. Please contact the admin.');
  }

  await client.from('portal_accounts').update({
    failed_login_attempts: 0,
    locked_until: null,
    last_login_at: nowIso(),
    updated_at: nowIso(),
  }).eq('id', account.id);

  return {
    accountId: account.id as string,
    role: role as PortalRole,
    linkedId: account.linked_id as string,
    email: account.email as string,
  };
}

export const RESET_CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const RESET_CODE_MAX_ATTEMPTS = 5;

function newResetCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

async function findPortalAccount(client: any, role: string, identifier: string) {
  const { data: byId, error: e1 } = await client.from('portal_accounts').select('id, role, linked_id, email').eq('role', role).eq('linked_id', identifier.toUpperCase()).maybeSingle();
  if (e1) throw new HttpError(500, e1.message);
  if (byId) return byId;
  const { data: byEmail, error: e2 } = await client.from('portal_accounts').select('id, role, linked_id, email').eq('role', role).ilike('email', identifier.toLowerCase()).maybeSingle();
  if (e2) throw new HttpError(500, e2.message);
  return byEmail || null;
}

export async function createPasswordResetRequest(roleInput: unknown, identifierInput: unknown, noteInput: unknown) {
  const role = String(roleInput || '').toUpperCase();
  if (role !== 'TUTOR' && role !== 'STUDENT') throw new HttpError(400, 'Invalid portal role.');
  const identifier = text(identifierInput, 160, 'Login ID or email', true);
  const note = text(noteInput, 500, 'Note');
  const client = db();
  const account = await findPortalAccount(client, role, identifier);
  const accountId: string | null = account?.id || null;

  if (accountId) {
    // Only the newest code must work: close older open requests for this account.
    await client.from('password_reset_requests')
      .update({ status: 'RESOLVED', resolved_at: nowIso(), resolved_by: 'SYSTEM_SUPERSEDED' })
      .eq('account_id', accountId).eq('status', 'OPEN');
  }

  const code = accountId ? newResetCode() : null;
  const expiresAt = code ? new Date(Date.now() + RESET_CODE_TTL_MS).toISOString() : null;
  const { error } = await client.from('password_reset_requests').insert({
    role, identifier, account_id: accountId, note: note || null,
    code, code_expires_at: expiresAt, code_attempts: 0,
  });
  if (error) throw new HttpError(500, error.message);
  await notify('ADMIN', 'admin', 'Password reset code request', `${role} account: ${identifier}. Open User Accounts to see the 6-digit code (valid for 10 minutes).`);
  return { message: 'Reset request sent. Ask the admin for the 6-digit code. The code is valid for 10 minutes.' };
}

/** Admin generates (or regenerates) a 6-digit reset code for an account. Valid for 10 minutes. */
export async function adminGenerateResetCode(adminEmail: string, accountId: string, ip?: string) {
  const client = db();
  const { data: account, error } = await client.from('portal_accounts').select('id, role, linked_id, email').eq('id', accountId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!account) throw new HttpError(404, 'Portal account not found.');

  const code = newResetCode();
  const expiresAt = new Date(Date.now() + RESET_CODE_TTL_MS).toISOString();

  const { data: existing, error: findErr } = await client.from('password_reset_requests')
    .select('id').eq('account_id', accountId).eq('status', 'OPEN')
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (findErr) throw new HttpError(500, findErr.message);

  if (existing) {
    const { error: upErr } = await client.from('password_reset_requests').update({
      code, code_expires_at: expiresAt, code_attempts: 0,
    }).eq('id', existing.id);
    if (upErr) throw new HttpError(500, upErr.message);
  } else {
    const { error: insErr } = await client.from('password_reset_requests').insert({
      role: account.role, identifier: account.linked_id, account_id: accountId,
      note: 'Reset code generated by admin', code, code_expires_at: expiresAt, code_attempts: 0,
    });
    if (insErr) throw new HttpError(500, insErr.message);
  }

  await audit('ADMIN', adminEmail, 'PORTAL_RESET_CODE_GENERATED', 'portal_accounts', accountId, { role: account.role, linkedId: account.linked_id }, ip);
  return { ok: true, code, expiresAt, message: 'Share this 6-digit code with the account holder. It is valid for 10 minutes.' };
}

/** Tutor/Student resets the password with the 6-digit code from the admin (valid for 10 minutes). */
export async function resetPasswordWithCode(body: any) {
  const role = String(body?.role || '').toUpperCase();
  if (role !== 'TUTOR' && role !== 'STUDENT') throw new HttpError(400, 'Invalid portal role.');
  const identifier = text(body?.identifier, 160, 'Login ID or email', true);
  const code = text(body?.code, 10, 'Reset code', true);
  if (!/^\d{6}$/.test(code)) throw new HttpError(400, 'Enter the 6-digit code given by the admin.');
  const newPassword = validatePasswordPolicy(body?.newPassword);
  if (body?.confirmPassword !== undefined && body.confirmPassword !== newPassword) {
    throw new HttpError(400, 'Password and Confirm Password do not match.');
  }

  const client = db();
  const account = await findPortalAccount(client, role, identifier);
  if (!account) throw new HttpError(400, 'No active reset request found. Send a new Forgot Password request.');

  const { data: reqRow, error: reqErr } = await client.from('password_reset_requests')
    .select('*').eq('account_id', account.id).eq('status', 'OPEN')
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (reqErr) throw new HttpError(500, reqErr.message);
  if (!reqRow || !reqRow.code) throw new HttpError(400, 'No active reset request found. Send a new Forgot Password request.');

  const attempts = Number(reqRow.code_attempts || 0);
  if (attempts >= RESET_CODE_MAX_ATTEMPTS) {
    await client.from('password_reset_requests').update({ status: 'RESOLVED', resolved_at: nowIso(), resolved_by: 'SYSTEM_TOO_MANY_ATTEMPTS' }).eq('id', reqRow.id);
    throw new HttpError(429, 'Too many wrong codes. Send a new Forgot Password request.');
  }

  if (!reqRow.code_expires_at || new Date(reqRow.code_expires_at).getTime() <= Date.now()) {
    throw new HttpError(400, 'This code has expired. Ask the admin for a new code or send a new Forgot Password request.');
  }

  if (!safeCompare(code, String(reqRow.code))) {
    const next = attempts + 1;
    await client.from('password_reset_requests').update({ code_attempts: next }).eq('id', reqRow.id);
    if (next >= RESET_CODE_MAX_ATTEMPTS) {
      await client.from('password_reset_requests').update({ status: 'RESOLVED', resolved_at: nowIso(), resolved_by: 'SYSTEM_TOO_MANY_ATTEMPTS' }).eq('id', reqRow.id);
      throw new HttpError(429, 'Too many wrong codes. Send a new Forgot Password request.');
    }
    throw new HttpError(400, `The code is not correct. ${RESET_CODE_MAX_ATTEMPTS - next} attempt(s) remaining.`);
  }

  const { error: upErr } = await client.from('portal_accounts').update({
    password_hash: hashPassword(newPassword),
    failed_login_attempts: 0,
    locked_until: null,
    updated_at: nowIso(),
  }).eq('id', account.id);
  if (upErr) throw new HttpError(500, upErr.message);

  await client.from('password_reset_requests').update({
    status: 'RESOLVED', resolved_at: nowIso(), resolved_by: 'SELF_RESET',
  }).eq('account_id', account.id).eq('status', 'OPEN');
  await audit(role, account.linked_id, 'PORTAL_PASSWORD_RESET_WITH_CODE', 'portal_accounts', account.id, {});
  await notify(role as PortalRole, account.linked_id, 'Password changed', 'Your password was reset with a one-time code. You can now log in with your new password.');
  return { ok: true, message: 'Password reset. You can now log in with your new password.' };
}

function safeCompare(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

// ======================================================
// ACCOUNT HELPERS / ME
// ======================================================

export async function getAccountById(accountId: string) {
  const { data, error } = await db().from('portal_accounts').select('*').eq('id', accountId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  return data;
}

export async function getMe(auth: PortalAuth) {
  if (auth.role === 'TUTOR') {
    const { data: tutor, error } = await db().from('tutors').select('*').eq('id', auth.linkedId).maybeSingle();
    if (error) throw new HttpError(500, error.message);
    if (!tutor) throw new HttpError(404, 'Tutor record not found.');
    return {
      role: 'TUTOR',
      linkedId: auth.linkedId,
      tutorId: tutor.id,
      fullName: tutor.full_name || 'Tutor',
      email: tutor.email || '',
      phone: tutor.phone || '',
      profilePhoto: tutor.profile_photo || '',
      highestQualification: tutor.highest_qualification || '',
      college: tutor.college || '',
      subjects: Array.isArray(tutor.subjects) ? tutor.subjects : [],
      classes: Array.isArray(tutor.classes) ? tutor.classes : [],
      teachingExperience: tutor.teaching_experience || '',
      teachingArea: tutor.teaching_area || 'India',
      teachingMode: tutor.teaching_mode || 'Student Home',
      availability: tutor.availability || '',
      aadhaarVerified: !!tutor.aadhaar_verified,
      accountStatus: 'APPROVED',
    };
  }
  const profile = await getStudentProfile(auth.linkedId);
  if (!profile) throw new HttpError(404, 'Student profile not found.');
  const tutor = profile.assigned_tutor_id ? await getTutorRow(profile.assigned_tutor_id) : null;
  return {
    role: 'STUDENT',
    linkedId: auth.linkedId,
    studentId: profile.id,
    fullName: profile.student_name,
    studentName: profile.student_name,
    guardianName: profile.guardian_name || '',
    guardianEmail: profile.guardian_email || '',
    guardianMobile: profile.guardian_mobile || '',
    classBoard: profile.class_board || '',
    subjects: Array.isArray(profile.subjects) ? profile.subjects : [],
    area: profile.area || 'India',
    assignedTutorId: profile.assigned_tutor_id || null,
    assignedTutorName: tutor?.full_name || '',
    scheduledTiming: profile.scheduled_timing || '',
    accountStatus: 'APPROVED',
  };
}

export async function getTutorRow(tutorId: string) {
  const { data, error } = await db().from('tutors').select('*').eq('id', tutorId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  return data;
}

export async function getStudentProfile(studentId: string) {
  const { data, error } = await db().from('student_profiles').select('*').eq('id', studentId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  return data;
}

export async function assertTutorAssigned(tutorId: string, studentId: string) {
  const { data, error } = await db()
    .from('tutor_student_assignments')
    .select('id, tutor_id, student_id')
    .eq('tutor_id', tutorId)
    .eq('student_id', studentId)
    .eq('active', true)
    .maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!data) throw new HttpError(403, 'You can access only students assigned to you.');
  return data;
}

// ======================================================
// ADMIN: STUDENT MANAGEMENT
// ======================================================

export async function listStudentsAdmin() {
  const client = db();
  const [profilesRes, tutorsRes, accountsRes, assignmentsRes] = await Promise.all([
    client.from('student_profiles').select('*').order('created_at', { ascending: false }),
    client.from('tutors').select('id, full_name, status, phone, email'),
    client.from('portal_accounts').select('id, role, linked_id, status, email, created_at').eq('role', 'STUDENT'),
    client.from('tutor_student_assignments').select('student_id, tutor_id, active').eq('active', true),
  ]);
  for (const r of [profilesRes, tutorsRes, accountsRes, assignmentsRes]) if (r.error) throw new HttpError(500, r.error.message);
  const tutorMap = new Map<string, any>((tutorsRes.data || []).map((t: any) => [t.id, t]));
  const accountMap = new Map<string, any>((accountsRes.data || []).map((a: any) => [a.linked_id, a]));
  const assignmentMap = new Map<string, any>((assignmentsRes.data || []).map((a: any) => [a.student_id, a]));
  return (profilesRes.data || []).map((p: any) => {
    const tutor = tutorMap.get(p.assigned_tutor_id);
    const acc = accountMap.get(p.id);
    return {
      ...p,
      tutorName: tutor?.full_name || '',
      tutorStatus: tutor?.status || '',
      accountStatus: acc?.status || 'NOT_REGISTERED',
      accountEmail: acc?.email || '',
      eligibleForRegistration: p.status === 'ACTIVE' && p.enrolled && p.classes_started && p.portal_registration_enabled,
      activeAssignmentId: assignmentMap.get(p.id)?.id || null,
    };
  });
}

export async function createStudentProfile(adminEmail: string, body: any) {
  const client = db();
  const requirementId = normalId(body?.requirementId, 'Tuition requirement ID');
  const { data: req, error } = await client.from('tuition_requirements').select('*').eq('id', requirementId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!req) throw new HttpError(404, 'Tuition requirement ID was not found. Create or use an existing HW requirement.');
  const { data: existing } = await client.from('student_profiles').select('id').eq('id', requirementId).maybeSingle();
  if (existing) throw new HttpError(409, 'A student profile already exists for this HW ID.');

  const guardianEmail = normalEmail(body?.guardianEmail, 'Parent/guardian email');
  const guardianMobile = normalPhone(body?.guardianMobile, 'Parent/guardian mobile number');
  const feeRateRaw = body?.feeRate;
  const feeRate = feeRateRaw === '' || feeRateRaw == null ? null : Number(feeRateRaw);
  if (feeRate !== null && (!Number.isFinite(feeRate) || feeRate < 0 || feeRate > 100000)) throw new HttpError(400, 'Fee rate must be a valid non-negative amount.');
  const tutorId = body?.assignedTutorId ? normalId(body.assignedTutorId, 'Tutor ID') : null;
  if (tutorId) await getTutorRow(tutorId);

  const subjects = Array.isArray(req.subjects) ? req.subjects : (Array.isArray(body?.subjects) ? body.subjects : []);
  const row = {
    id: requirementId,
    req_code: req.req_code || req.id,
    student_name: text(body?.studentName, 120, 'Student name') || req.student_name || 'Student',
    guardian_name: text(body?.guardianName, 120, 'Parent/guardian name') || req.parent_name || '',
    guardian_email: guardianEmail,
    guardian_mobile: guardianMobile,
    class_board: text(body?.classBoard, 120, 'Class / Board') || (Array.isArray(req.classes) ? req.classes.join(', ') : ''),
    subjects,
    area: req.area || 'India',
    assigned_tutor_id: null,
    scheduled_timing: text(body?.scheduledTiming, 120, 'Scheduled timing') || `${req.time_from || ''}${req.time_from && req.time_to ? ' - ' : ''}${req.time_to || ''}`,
    fee_rate: feeRate,
    enrolled: !!body?.enrolled,
    classes_started: !!body?.classesStarted,
    portal_registration_enabled: !!body?.portalRegistrationEnabled,
    status: 'ACTIVE',
  };
  const { data: profile, error: insErr } = await client.from('student_profiles').insert(row).select('*').single();
  if (insErr) {
    if (isUniqueViolation(insErr)) throw new HttpError(409, 'A student profile already exists for this HW ID.');
    throw new HttpError(500, insErr.message);
  }
  if (tutorId) await assignTutorToStudent(adminEmail, tutorId, requirementId);
  await audit('ADMIN', adminEmail, 'STUDENT_PROFILE_CREATED', 'student_profiles', requirementId, { enrolled: row.enrolled, classesStarted: row.classes_started });
  return getStudentProfile(requirementId);
}

export async function updateStudentProfile(adminEmail: string, studentId: string, body: any) {
  const client = db();
  const existing = await getStudentProfile(studentId);
  if (!existing) throw new HttpError(404, 'Student profile not found.');
  const patch: any = { updated_at: nowIso() };
  if (body?.guardianName !== undefined) patch.guardian_name = text(body.guardianName, 120, 'Parent/guardian name');
  if (body?.guardianEmail !== undefined) patch.guardian_email = normalEmail(body.guardianEmail, 'Parent/guardian email');
  if (body?.guardianMobile !== undefined) patch.guardian_mobile = normalPhone(body.guardianMobile, 'Parent/guardian mobile number');
  if (body?.classBoard !== undefined) patch.class_board = text(body.classBoard, 120, 'Class / Board');
  if (body?.scheduledTiming !== undefined) patch.scheduled_timing = text(body.scheduledTiming, 120, 'Scheduled timing');
  if (body?.feeRate !== undefined) {
    if (body.feeRate === '' || body.feeRate == null) patch.fee_rate = null;
    else {
      const fee = Number(body.feeRate);
      if (!Number.isFinite(fee) || fee < 0 || fee > 100000) throw new HttpError(400, 'Fee rate must be a valid non-negative amount.');
      patch.fee_rate = fee;
    }
  }
  for (const key of ['enrolled', 'classesStarted', 'portalRegistrationEnabled'] as const) {
    if (body?.[key] !== undefined) {
      const col = key === 'classesStarted' ? 'classes_started' : key === 'portalRegistrationEnabled' ? 'portal_registration_enabled' : 'enrolled';
      patch[col] = !!body[key];
    }
  }
  if (body?.status !== undefined) {
    if (!['ACTIVE', 'SUSPENDED'].includes(body.status)) throw new HttpError(400, 'Invalid student status.');
    patch.status = body.status;
  }
  const { data, error } = await client.from('student_profiles').update(patch).eq('id', studentId).select('*').maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (patch.status === 'SUSPENDED') {
    await client.from('portal_accounts').update({ status: 'SUSPENDED', updated_at: nowIso() }).eq('role', 'STUDENT').eq('linked_id', studentId);
  }
  await audit('ADMIN', adminEmail, 'STUDENT_PROFILE_UPDATED', 'student_profiles', studentId, patch);
  return data;
}

// ======================================================
// ADMIN: TUTOR <-> STUDENT ASSIGNMENTS
// ======================================================

export async function assignTutorToStudent(adminEmail: string, tutorIdInput: unknown, studentIdInput: unknown) {
  const client = db();
  const tutorId = normalId(tutorIdInput, 'Tutor ID');
  const studentId = normalId(studentIdInput, 'Student ID');
  const [tutor, profile] = await Promise.all([getTutorRow(tutorId), getStudentProfile(studentId)]);
  if (!tutor) throw new HttpError(404, 'Tutor ID was not found.');
  if (!profile) throw new HttpError(404, 'Student profile was not found.');

  const now = nowIso();
  const { error: endErr } = await client.from('tutor_student_assignments')
    .update({ active: false, ended_at: now })
    .eq('student_id', studentId)
    .eq('active', true);
  if (endErr) throw new HttpError(500, endErr.message);

  const { data: assignment, error: insErr } = await client.from('tutor_student_assignments')
    .insert({ tutor_id: tutorId, student_id: studentId, active: true, assigned_by: adminEmail })
    .select('*').single();
  if (insErr) throw new HttpError(500, insErr.message);

  await client.from('student_profiles').update({ assigned_tutor_id: tutorId, updated_at: now }).eq('id', studentId);
  await client.from('tuition_requirements').update({
    assigned_tutor_id: tutorId,
    assigned_tutor_name: tutor.full_name || tutorId,
    status: profile.classes_started ? 'Tuition Started' : 'Tutor Assigned',
    updated_at: now,
  }).eq('id', studentId).in('status', ['New', 'Contacted', 'Searching', 'Tutor Assigned', 'Demo Scheduled', 'Filled', 'Tuition Started']);

  await notify('TUTOR', tutorId, 'New student assigned', `${profile.student_name} (${studentId}) is now assigned to you.`);
  await audit('ADMIN', adminEmail, 'TUTOR_ASSIGNED', 'tutor_student_assignments', assignment.id, { tutorId, studentId });
  return assignment;
}

// ======================================================
// ATTENDANCE
// ======================================================

export function summarizeAttendance(records: any[]) {
  const present = records.filter((r) => r.status === 'PRESENT').length;
  const notHeld = records.filter((r) => r.status === 'CLASS_NOT_HELD').length;
  const totalMarked = present + notHeld;
  return {
    presentDays: present,
    notHeldDays: notHeld,
    absentDays: notHeld,
    totalClassesCompleted: present,
    totalMarked,
    attendancePercentage: totalMarked > 0 ? Math.round((present / totalMarked) * 100) : 0,
  };
}

export async function markAttendance(auth: PortalAuth, body: any) {
  const studentId = normalId(body?.studentId, 'Student ID');
  let status = String(body?.status || 'PRESENT').toUpperCase();
  // "ABSENT" is the tutor-facing word; it is stored as CLASS_NOT_HELD in the database.
  if (status === 'ABSENT') status = 'CLASS_NOT_HELD';
  if (status !== 'PRESENT' && status !== 'CLASS_NOT_HELD') throw new HttpError(400, 'Attendance status must be PRESENT or ABSENT.');
  await assertTutorAssigned(auth.linkedId, studentId);
  // Reason is optional for Absent (simple one-tap flow); default keeps the DB record readable.
  const reason = text(body?.reason, 300, 'Reason') || 'Absent';

  const client = db();
  const now = istNow();
  const existing = await client.from('attendance_records').select('id').eq('student_id', studentId).eq('attendance_date', now.date).maybeSingle();
  if (existing.data) throw new HttpError(409, 'Attendance is already recorded for this student today.');

  const row: any = {
    student_id: studentId,
    tutor_id: auth.linkedId,
    attendance_date: now.date,
    status,
    check_in_time: status === 'PRESENT' ? now.time : null,
    check_out_time: null,
    topic_covered: null,
    reason: status === 'CLASS_NOT_HELD' ? reason : null,
    marked_by_role: 'TUTOR',
    marked_by_id: auth.linkedId,
  };
  const { data, error } = await client.from('attendance_records').insert(row).select('*').single();
  if (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, 'Attendance is already recorded for this student today.');
    throw new HttpError(500, error.message);
  }
  return data;
}

export async function getTutorAttendance(tutorId: string, query: any) {
  const client = db();
  let year: number;
  let month: number;
  const now = istNow();
  if (query?.year && query?.month) ({ year, month } = parsePeriod(query));
  else { year = now.year; month = now.month; }
  const studentId = query?.studentId ? normalId(query.studentId, 'Student ID') : null;
  if (studentId) await assertTutorAssigned(tutorId, studentId);
  const { start, end } = monthRange(year, month);
  let q = client.from('attendance_records').select('*').eq('tutor_id', tutorId).gte('attendance_date', start).lt('attendance_date', end).order('attendance_date', { ascending: true });
  if (studentId) q = q.eq('student_id', studentId);
  const { data, error } = await q;
  if (error) throw new HttpError(500, error.message);
  const records = data || [];
  return { month, year, records, summary: summarizeAttendance(records) };
}

export async function getTutorStudents(tutorId: string) {
  const client = db();
  const now = istNow();
  const { data: assignments, error } = await client.from('tutor_student_assignments').select('student_id').eq('tutor_id', tutorId).eq('active', true);
  if (error) throw new HttpError(500, error.message);
  const ids = (assignments || []).map((a: any) => a.student_id);
  if (ids.length === 0) return [];

  const { start, end } = monthRange(now.year, now.month);
  const [profilesRes, todayRes, reportsRes, homeworkRes] = await Promise.all([
    client.from('student_profiles').select('*').in('id', ids),
    client.from('attendance_records').select('*').in('student_id', ids).eq('attendance_date', now.date),
    client.from('monthly_reports').select('*').in('student_id', ids).eq('month', now.month).eq('year', now.year),
    client.from('homework').select('id, student_id, title, due_date, status').in('student_id', ids),
  ]);
  for (const r of [profilesRes, todayRes, reportsRes, homeworkRes]) if (r.error) throw new HttpError(500, r.error.message);
  // Only load submissions that belong to these students' homework (not the whole table).
  const hwIds = (homeworkRes.data || []).map((h: any) => h.id);
  const subRes: any = hwIds.length ? await client.from('homework_submissions').select('homework_id, status').in('homework_id', hwIds) : { data: [], error: null };
  if (subRes.error) throw new HttpError(500, subRes.error.message);
  const todayMap = new Map<string, any>((todayRes.data || []).map((r: any) => [r.student_id, r]));
  const reportMap = new Map<string, any>((reportsRes.data || []).map((r: any) => [r.student_id, r]));
  const submittedIds = new Set((subRes.data || []).filter((s: any) => s.status === 'SUBMITTED' || s.status === 'COMPLETED').map((s: any) => s.homework_id));
  const pendingHomeworkMap = new Map<string, number>();
  for (const hw of homeworkRes.data || []) {
    if (hw.status === 'PUBLISHED' && !submittedIds.has(hw.id)) pendingHomeworkMap.set(hw.student_id, (pendingHomeworkMap.get(hw.student_id) || 0) + 1);
  }

  return (profilesRes.data || []).map((p: any) => {
    const today = todayMap.get(p.id);
    const report = reportMap.get(p.id);
    return {
      id: p.id,
      reqCode: p.req_code || p.id,
      studentName: p.student_name,
      classBoard: p.class_board,
      subjects: p.subjects || [],
      area: p.area || 'India',
      scheduledTiming: p.scheduled_timing || '',
      feeRate: p.fee_rate,
      guardianMobile: p.guardian_mobile,
      todayAttendance: today ? { id: today.id, status: today.status, checkInTime: today.check_in_time, reason: today.reason } : null,
      monthlyReportStatus: report?.status || 'NOT_SUBMITTED',
      monthlyReportId: report?.id || null,
      pendingHomeworkCount: pendingHomeworkMap.get(p.id) || 0,
    };
  }).sort((a: any, b: any) => String(a.reqCode).localeCompare(String(b.reqCode)));
}

export async function getTutorStudentRecord(tutorId: string, studentIdInput: string, query: any) {
  const client = db();
  const studentId = normalId(studentIdInput, 'Student ID');
  await assertTutorAssigned(tutorId, studentId);
  const profile = await getStudentProfile(studentId);
  if (!profile) throw new HttpError(404, 'Student not found.');
  const now = istNow();
  const year = Number(query?.year) || now.year;
  const month = Number(query?.month) || now.month;
  const { start, end } = monthRange(year, month);
  const [attRes, repRes, hwRes, testRes] = await Promise.all([
    client.from('attendance_records').select('*').eq('student_id', studentId).gte('attendance_date', start).lt('attendance_date', end).order('attendance_date', { ascending: true }),
    client.from('monthly_reports').select('*').eq('tutor_id', tutorId).eq('student_id', studentId).eq('year', year).eq('month', month).maybeSingle(),
    client.from('homework').select('*, homework_submissions(id, status, tutor_feedback, submitted_at)').eq('student_id', studentId).order('created_at', { ascending: false }).limit(10),
    client.from('tests').select('*, test_results(marks_obtained, grade_remarks, tutor_feedback)').eq('student_id', studentId).order('test_date', { ascending: false }).limit(10),
  ]);
  for (const r of [attRes, repRes, hwRes, testRes]) if (r.error) throw new HttpError(500, r.error.message);
  return {
    profile: {
      id: profile.id, studentName: profile.student_name, classBoard: profile.class_board, subjects: profile.subjects || [],
      area: profile.area, scheduledTiming: profile.scheduled_timing, guardianName: profile.guardian_name, guardianMobile: profile.guardian_mobile,
      feeRate: profile.fee_rate,
    },
    period: { month, year },
    attendance: { records: attRes.data || [], summary: summarizeAttendance(attRes.data || []) },
    report: repRes.data || null,
    homework: hwRes.data || [],
    tests: testRes.data || [],
  };
}

export async function getTutorDashboard(tutorId: string) {
  const client = db();
  const now = istNow();
  const { start, end } = monthRange(now.year, now.month);
  const students = await getTutorStudents(tutorId);
  const studentIds = students.map((s: any) => s.id);
  const [attRes, reportsRes, notifRes, payRes] = await Promise.all([
    client.from('attendance_records').select('*').eq('tutor_id', tutorId).gte('attendance_date', start).lt('attendance_date', end),
    studentIds.length ? client.from('monthly_reports').select('*').eq('tutor_id', tutorId).eq('month', now.month).eq('year', now.year) : Promise.resolve({ data: [], error: null } as any),
    client.from('notifications').select('*').eq('user_role', 'TUTOR').eq('user_id', tutorId).order('created_at', { ascending: false }).limit(8),
    client.from('salary_payments').select('*').eq('tutor_id', tutorId).eq('month', now.month).eq('year', now.year).maybeSingle(),
  ]);
  for (const r of [attRes, reportsRes, notifRes]) if (r.error) throw new HttpError(500, r.error.message);
  const attendance = summarizeAttendance(attRes.data || []);
  const reportMap = new Map<string, any>((reportsRes.data || []).map((r: any) => [r.student_id, r]));
  const pendingReports = students.filter((s: any) => {
    const r: any = reportMap.get(s.id);
    return !r || ['CORRECTION_REQUIRED', 'REJECTED'].includes(r.status);
  }).length;
  const approvedReports = (reportsRes.data || []).filter((r: any) => r.status === 'APPROVED');
  const salary = {
    month: now.month, year: now.year,
    approvedClasses: approvedReports.reduce((n: number, r: any) => n + Number(r.total_classes || 0), 0),
    approvedAmount: approvedReports.reduce((n: number, r: any) => n + Number(r.total_fee || 0), 0),
    payment: payRes?.data || null,
  };
  return {
    today: { date: now.date, time: now.time },
    students,
    stats: {
      assignedStudents: students.length,
      todayClassesCompleted: students.filter((s: any) => s.todayAttendance?.status === 'PRESENT').length,
      todayClassesPending: students.filter((s: any) => !s.todayAttendance).length,
      monthlyClassesCompleted: attendance.totalClassesCompleted,
      monthlyAttendancePercentage: attendance.attendancePercentage,
      pendingMonthlyReports: pendingReports,
      pendingHomeworkReviews: await countPendingHomeworkReviews(studentIds),
    },
    salary,
    notifications: notifRes.data || [],
  };
}

async function countPendingHomeworkReviews(studentIds: string[]): Promise<number> {
  if (studentIds.length === 0) return 0;
  const client = db();
  const { data: hw } = await client.from('homework').select('id').in('student_id', studentIds);
  const ids = (hw || []).map((h: any) => h.id);
  if (ids.length === 0) return 0;
  const { data: subs } = await client.from('homework_submissions').select('id, status').in('homework_id', ids).eq('status', 'SUBMITTED');
  return (subs || []).length;
}

// ======================================================
// ADMIN: ATTENDANCE VIEW / CORRECTION
// ======================================================

async function enrichStudentTutorMaps(rows: any[]) {
  const client = db();
  const studentIds = Array.from(new Set(rows.map((r) => r.student_id).filter(Boolean)));
  const tutorIds = Array.from(new Set(rows.map((r) => r.tutor_id).filter(Boolean)));
  const [pRes, tRes] = await Promise.all([
    studentIds.length ? client.from('student_profiles').select('id, student_name, req_code').in('id', studentIds) : Promise.resolve({ data: [] } as any),
    tutorIds.length ? client.from('tutors').select('id, full_name').in('id', tutorIds) : Promise.resolve({ data: [] } as any),
  ]);
  const pMap = new Map<string, any>((pRes.data || []).map((p: any) => [p.id, p]));
  const tMap = new Map<string, any>((tRes.data || []).map((t: any) => [t.id, t]));
  return { pMap, tMap };
}

export async function listAdminAttendance(query: any) {
  const client = db();
  let q = client.from('attendance_records').select('*').order('attendance_date', { ascending: false }).limit(1000);
  if (query?.tutorId) q = q.eq('tutor_id', normalId(query.tutorId, 'Tutor ID'));
  if (query?.studentId) q = q.eq('student_id', normalId(query.studentId, 'Student ID'));
  if (query?.from) q = q.gte('attendance_date', optionalDate(query.from, 'From date'));
  if (query?.to) q = q.lte('attendance_date', optionalDate(query.to, 'To date'));
  if (query?.date) q = q.eq('attendance_date', optionalDate(query.date, 'Date'));
  if (!query?.date && !query?.from && !query?.to) {
    const now = istNow();
    const { start, end } = monthRange(now.year, now.month);
    q = q.gte('attendance_date', start).lt('attendance_date', end);
  }
  const { data, error } = await q;
  if (error) throw new HttpError(500, error.message);
  const { pMap, tMap } = await enrichStudentTutorMaps(data || []);
  return (data || []).map((r: any) => ({ ...r, studentName: pMap.get(r.student_id)?.student_name || r.student_id, tutorName: tMap.get(r.tutor_id)?.full_name || r.tutor_id }));
}

export async function adminCorrectAttendance(adminEmail: string, id: string, body: any, ip?: string) {
  const client = db();
  const reason = text(body?.reason, 500, 'Correction reason', true);
  if (reason.length < 3) throw new HttpError(400, 'A correction reason is required.');
  const { data: before, error } = await client.from('attendance_records').select('*').eq('id', id).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!before) throw new HttpError(404, 'Attendance record not found.');
  const status = body?.status ? String(body.status).toUpperCase() : before.status;
  if (!['PRESENT', 'CLASS_NOT_HELD'].includes(status)) throw new HttpError(400, 'Invalid attendance status.');
  const patch = {
    status,
    check_in_time: body?.checkInTime !== undefined ? text(body.checkInTime, 20, 'Time in') || null : before.check_in_time,
    check_out_time: body?.checkOutTime !== undefined ? text(body.checkOutTime, 20, 'Time out') || null : before.check_out_time,
    topic_covered: body?.topicCovered !== undefined ? text(body.topicCovered, 500, 'Topic') || null : before.topic_covered,
    reason: status === 'CLASS_NOT_HELD' ? reason : (before.reason || null),
    updated_at: nowIso(),
  };
  const { data: after, error: upErr } = await client.from('attendance_records').update(patch).eq('id', id).select('*').maybeSingle();
  if (upErr) throw new HttpError(500, upErr.message);
  await audit('ADMIN', adminEmail, 'ATTENDANCE_CORRECTED', 'attendance_records', id, { before, after, reason }, ip);

  // Keep a visible trail inside any existing monthly report for the same student/month.
  const d = new Date(`${before.attendance_date}T00:00:00Z`);
  const { data: report } = await client.from('monthly_reports')
    .select('id').eq('student_id', before.student_id).eq('month', d.getUTCMonth() + 1).eq('year', d.getUTCFullYear()).maybeSingle();
  if (report) {
    await client.from('monthly_report_history').insert({
      report_id: report.id, action: 'ADMIN_ATTENDANCE_CORRECTION', status: 'ATTENDANCE', reason,
      actor_role: 'ADMIN', actor_id: adminEmail, snapshot: { before, after },
    });
    await notify('TUTOR', before.tutor_id, 'Attendance record corrected by admin', `${before.attendance_date}: ${reason}. Open the monthly report and request correction / resubmit if needed.`);
  }
  return after;
}

// ======================================================
// NOTIFICATIONS
// ======================================================

export async function listNotifications(userRole: string, userId: string) {
  const { data, error } = await db().from('notifications').select('*').eq('user_role', userRole).eq('user_id', userId).order('created_at', { ascending: false }).limit(60);
  if (error) throw new HttpError(500, error.message);
  return data || [];
}

export async function markNotificationRead(userRole: string, userId: string, id: string) {
  const { data, error } = await db().from('notifications').update({ read_at: nowIso() }).eq('id', id).eq('user_role', userRole).eq('user_id', userId).select('*').maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!data) throw new HttpError(404, 'Notification not found.');
  return data;
}

// ======================================================
// PRIVATE FILES
// ======================================================

const FILE_PURPOSES: Record<string, { buckets: string; mime: 'image' | 'doc' }> = {
  report_page_1: { buckets: 'portal-monthly-reports', mime: 'image' },
  report_page_2: { buckets: 'portal-monthly-reports', mime: 'image' },
  homework_attachment: { buckets: 'portal-homework', mime: 'doc' },
  homework_submission: { buckets: 'portal-homework', mime: 'doc' },
  assignment_attachment: { buckets: 'portal-assignments', mime: 'doc' },
  assignment_submission: { buckets: 'portal-assignments', mime: 'doc' },
};

const ROLE_PURPOSES: Record<PortalRole, string[]> = {
  TUTOR: ['report_page_1', 'report_page_2', 'homework_attachment', 'assignment_attachment'],
  STUDENT: ['homework_submission', 'assignment_submission'],
};

export async function uploadPortalFile(auth: PortalAuth, body: any) {
  const purpose = text(body?.purpose, 40, 'Upload purpose', true);
  if (!ROLE_PURPOSES[auth.role].includes(purpose)) throw new HttpError(403, 'You are not allowed to upload this file type.');
  const config = FILE_PURPOSES[purpose];
  const fileName = text(body?.fileName, 160, 'File name') || 'upload';
  let validated: { buffer: Buffer; contentType: string };
  try {
    validated = validateUploadData(String(body?.fileData || ''));
  } catch (err: any) {
    throw new HttpError(400, err?.message || 'Invalid file upload.');
  }
  const isImage = ['image/jpeg', 'image/png', 'image/webp'].includes(validated.contentType);
  if (config.mime === 'image' && !isImage) throw new HttpError(400, 'Only JPG, PNG or WEBP photographs are accepted for this upload.');
  const extMap: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
  const ext = extMap[validated.contentType];
  const client = db();
  const fileId = crypto.randomUUID();
  const storagePath = `${purpose}/${auth.linkedId}/${fileId}.${ext}`;
  const { error: upErr } = await client.storage.from(config.buckets).upload(storagePath, validated.buffer, { contentType: validated.contentType, upsert: false });
  if (upErr) throw new HttpError(502, `Private storage upload failed: ${upErr.message}`);
  const row = {
    id: fileId,
    bucket: config.buckets,
    storage_path: storagePath,
    owner_role: auth.role,
    owner_id: auth.linkedId,
    purpose,
    original_name: fileName,
    mime_type: validated.contentType,
    size_bytes: validated.buffer.length,
  };
  const { data, error } = await client.from('portal_files').insert(row).select('*').single();
  if (error) {
    await client.storage.from(config.buckets).remove([storagePath]).catch(() => {});
    throw new HttpError(500, error.message);
  }
  return data;
}

export async function getAuthorizedFile(fileId: string, auth: AnyAuth) {
  const client = db();
  const { data: file, error } = await client.from('portal_files').select('*').eq('id', fileId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!file) throw new HttpError(404, 'File not found.');
  if (auth.kind === 'ADMIN') return file;
  if (file.owner_role === auth.kind && file.owner_id === auth.linkedId) return file;

  // A tutor can open submissions sent by their own assigned students.
  if (auth.kind === 'TUTOR' && (file.purpose === 'homework_submission' || file.purpose === 'assignment_submission')) {
    const table = file.purpose === 'homework_submission' ? 'homework_submissions' : 'assignment_submissions';
    const parentTable = file.purpose === 'homework_submission' ? 'homework' : 'assignments';
    const { data: sub } = await client.from(table).select('id, ' + (file.purpose === 'homework_submission' ? 'homework_id' : 'assignment_id')).eq('file_id', fileId).maybeSingle();
    if (sub) {
      const parentId = file.purpose === 'homework_submission' ? (sub as any).homework_id : (sub as any).assignment_id;
      const { data: parent } = await client.from(parentTable).select('tutor_id').eq('id', parentId).maybeSingle();
      if (parent?.tutor_id === auth.linkedId) return file;
    }
  }

  // A student can open tutor attachments for their own homework/assignments and photos of their own APPROVED monthly reports.
  if (auth.kind === 'STUDENT') {
    if (file.purpose === 'homework_attachment') {
      const { data: hw } = await client.from('homework').select('student_id, status').eq('attachment_file_id', fileId).eq('student_id', auth.linkedId).eq('status', 'PUBLISHED').maybeSingle();
      if (hw) return file;
    }
    if (file.purpose === 'assignment_attachment') {
      const { data: asg } = await client.from('assignments').select('student_id, status').eq('attachment_file_id', fileId).eq('student_id', auth.linkedId).eq('status', 'PUBLISHED').maybeSingle();
      if (asg) return file;
    }
    if (file.purpose === 'report_page_1' || file.purpose === 'report_page_2') {
      const { data: photo } = await client.from('monthly_report_photos').select('report_id').eq('file_id', fileId).maybeSingle();
      if (photo) {
        const { data: report } = await client.from('monthly_reports').select('student_id, status').eq('id', photo.report_id).eq('student_id', auth.linkedId).eq('status', 'APPROVED').maybeSingle();
        if (report) return file;
      }
    }
  }
  throw new HttpError(403, 'You are not authorized to access this file.');
}

// Admin only helper used by account management and overview.
export async function listAdminAccounts() {
  const client = db();
  const [accountsRes, tutorsRes, profilesRes, resetRes] = await Promise.all([
    client.from('portal_accounts').select('id, role, linked_id, email, phone, status, failed_login_attempts, locked_until, last_login_at, created_at, updated_at').order('created_at', { ascending: false }),
    client.from('tutors').select('id, full_name, status, aadhaar_verified, phone, email'),
    client.from('student_profiles').select('id, student_name, req_code, assigned_tutor_id'),
    client.from('password_reset_requests').select('*').order('created_at', { ascending: false }).limit(50),
  ]);
  for (const r of [accountsRes, tutorsRes, profilesRes, resetRes]) if (r.error) throw new HttpError(500, r.error.message);
  const tutorMap = new Map<string, any>((tutorsRes.data || []).map((t: any) => [t.id, t]));
  const profileMap = new Map<string, any>((profilesRes.data || []).map((p: any) => [p.id, p]));
  return {
    accounts: (accountsRes.data || []).map((a: any) => {
      const t = a.role === 'TUTOR' ? tutorMap.get(a.linked_id) : null;
      const p = a.role === 'STUDENT' ? profileMap.get(a.linked_id) : null;
      return {
        ...a,
        name: t?.full_name || p?.student_name || a.linked_id,
        linkedStatus: t?.status || (p ? 'STUDENT_PROFILE' : ''),
        identityVerified: !!t?.aadhaar_verified,
        phoneStatus: 'Phone Number Matched',
      };
    }),
    resetRequests: resetRes.data || [],
  };
}

export async function adminUpdateAccount(adminEmail: string, id: string, body: any, ip?: string) {
  const client = db();
  const status = String(body?.status || '');
  if (!['APPROVED', 'REJECTED', 'SUSPENDED', 'PENDING_ADMIN_APPROVAL'].includes(status)) throw new HttpError(400, 'Invalid account status.');
  const { data: account, error } = await client.from('portal_accounts').select('*').eq('id', id).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!account) throw new HttpError(404, 'Portal account not found.');
  const note = text(body?.note, 500, 'Note');

  let tutorProfile: any = null;
  if (account.role === 'TUTOR') {
    tutorProfile = await getTutorRow(account.linked_id);
    if (!tutorProfile) throw new HttpError(404, 'Linked tutor record not found.');
    if (status === 'APPROVED') {
      const identityVerified = !!body?.identityVerified || !!tutorProfile.aadhaar_verified;
      if (!identityVerified) throw new HttpError(400, 'Verify the tutor identity documents first. Tick the identity verification confirmation to approve this account.');
      if (body?.identityVerified && !tutorProfile.aadhaar_verified) {
        const { error: tErr } = await client.from('tutors').update({ aadhaar_verified: true, status: 'Approved' }).eq('id', account.linked_id);
        if (tErr) throw new HttpError(500, tErr.message);
      }
    }
    if (status === 'SUSPENDED') {
      await client.from('tutors').update({ status: 'INACTIVE' }).eq('id', account.linked_id);
    } else if (status === 'APPROVED') {
      await client.from('tutors').update({ status: 'Approved' }).eq('id', account.linked_id);
    }
  } else {
    if (status === 'APPROVED') {
      const profile = await getStudentProfile(account.linked_id);
      if (!profile) throw new HttpError(404, 'Linked student profile not found.');
      if (profile.status !== 'ACTIVE') throw new HttpError(400, 'The student profile is suspended. Activate it first.');
    }
  }

  const patch: any = { status, updated_at: nowIso() };
  if (status === 'APPROVED' || status === 'REJECTED') { patch.failed_login_attempts = 0; patch.locked_until = null; }
  const { data: updated, error: upErr } = await client.from('portal_accounts').update(patch).eq('id', id).select('id, role, linked_id, email, phone, status, updated_at').single();
  if (upErr) throw new HttpError(500, upErr.message);

  if (account.role === 'STUDENT' && status === 'SUSPENDED') {
    await client.from('student_profiles').update({ status: 'SUSPENDED', updated_at: nowIso() }).eq('id', account.linked_id);
  }
  const studentAccount = account.role === 'STUDENT' ? await getStudentProfile(account.linked_id) : null;
  await audit('ADMIN', adminEmail, 'PORTAL_ACCOUNT_' + status, 'portal_accounts', id, { role: account.role, linkedId: account.linked_id, note, identityVerified: body?.identityVerified }, ip);
  await notify(account.role as PortalRole, account.linked_id, `Account ${status.replace(/_/g, ' ').toLowerCase()}`, note || `Your portal account status is now ${status}.`);
  if (status === 'APPROVED' && account.role === 'STUDENT' && studentAccount?.assigned_tutor_id) {
    await notify('TUTOR', studentAccount.assigned_tutor_id, 'Student account approved', `${studentAccount.student_name} can now log in to the Student Portal.`);
  }
  return updated;
}

export async function adminPortalOverview() {
  const client = db();
  const now = istNow();
  const { start, end } = monthRange(now.year, now.month);
  const [tutorsRes, profilesRes, accountsRes, attRes, reportsRes, hwRes, subRes, testsRes] = await Promise.all([
    client.from('tutors').select('id, status'),
    client.from('student_profiles').select('id, status'),
    client.from('portal_accounts').select('id, role, status'),
    client.from('attendance_records').select('id, status, attendance_date').gte('attendance_date', start).lt('attendance_date', end),
    client.from('monthly_reports').select('id, status, month, year').eq('month', now.month).eq('year', now.year),
    client.from('homework').select('id, status'),
    client.from('homework_submissions').select('id, homework_id, status'),
    client.from('tests').select('id, test_date').gte('test_date', now.date),
  ]);
  for (const r of [tutorsRes, profilesRes, accountsRes, attRes, reportsRes, hwRes, subRes, testsRes]) if (r.error) throw new HttpError(500, r.error.message);
  const accounts = accountsRes.data || [];
  const attendance = attRes.data || [];
  const reports = reportsRes.data || [];
  const completedHomework = new Set((subRes.data || []).filter((s: any) => s.status === 'COMPLETED').map((s: any) => s.homework_id));
  const pendingHomework = (hwRes.data || []).filter((h: any) => h.status === 'PUBLISHED' && !completedHomework.has(h.id)).length;
  return {
    totalTutors: (tutorsRes.data || []).length,
    totalStudents: (profilesRes.data || []).length,
    activeTutors: accounts.filter((a: any) => a.role === 'TUTOR' && a.status === 'APPROVED').length,
    activeStudents: accounts.filter((a: any) => a.role === 'STUDENT' && a.status === 'APPROVED').length,
    pendingAccounts: accounts.filter((a: any) => a.status === 'PENDING_ADMIN_APPROVAL').length,
    suspendedAccounts: accounts.filter((a: any) => a.status === 'SUSPENDED').length,
    todaysAttendance: attendance.filter((r: any) => r.attendance_date === now.date && r.status === 'PRESENT').length,
    monthlyClassesCompleted: attendance.filter((r: any) => r.status === 'PRESENT').length,
    reportsSubmitted: reports.filter((r: any) => r.status !== 'NOT_SUBMITTED').length,
    reportsPending: reports.filter((r: any) => ['SUBMITTED', 'UNDER_REVIEW'].includes(r.status)).length,
    reportsRequiringCorrection: reports.filter((r: any) => r.status === 'CORRECTION_REQUIRED').length,
    pendingHomework,
    upcomingTests: (testsRes.data || []).length,
  };
}

// ======================================================
// ADMIN: BROADCAST NOTIFICATIONS (all tutors / all students & parents)
// ======================================================
export async function adminBroadcastNotification(adminEmail: string, body: any, ip?: string) {
  const client = db();
  const title = text(body?.title, 140, 'Notification title', true);
  const message = text(body?.body, 2000, 'Notification message', true);
  const category = text(body?.category, 40, 'Category') || 'General';
  const link = text(body?.link, 200, 'Link');
  const audience = String(body?.audience || 'ALL').toUpperCase();
  if (!['ALL', 'TUTORS', 'STUDENTS'].includes(audience)) throw new HttpError(400, 'Audience must be ALL, TUTORS or STUDENTS.');

  const wantTutors = audience !== 'STUDENTS';
  const wantStudents = audience !== 'TUTORS';
  const [tutorsRes, studentsRes] = await Promise.all([
    wantTutors ? client.from('tutors').select('id, is_hidden') : Promise.resolve({ data: [], error: null } as any),
    wantStudents ? client.from('student_profiles').select('id').eq('status', 'ACTIVE') : Promise.resolve({ data: [], error: null } as any),
  ]);
  for (const r of [tutorsRes, studentsRes]) if (r.error) throw new HttpError(500, r.error.message);
  const tutorIds: string[] = (tutorsRes.data || []).filter((t: any) => !t.is_hidden).map((t: any) => t.id).filter(Boolean);
  const studentIds: string[] = (studentsRes.data || []).map((s: any) => s.id).filter(Boolean);

  const fullTitle = category && category !== 'General' ? `[${category}] ${title}` : title;
  const rows = [
    ...tutorIds.map((id) => ({ user_role: 'TUTOR', user_id: id, title: fullTitle, body: message, link: link || null })),
    ...studentIds.map((id) => ({ user_role: 'STUDENT', user_id: id, title: fullTitle, body: message, link: link || null })),
  ];
  if (rows.length === 0) throw new HttpError(400, 'No tutors or students found for the selected audience.');
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await client.from('notifications').insert(rows.slice(i, i + 500));
    if (error) throw new HttpError(500, error.message);
  }
  await audit('ADMIN', adminEmail, 'NOTIFICATION_BROADCAST', 'notifications', category, { title: fullTitle, audience, tutors: tutorIds.length, students: studentIds.length }, ip);
  return { ok: true, title: fullTitle, audience, tutors: tutorIds.length, students: studentIds.length };
}

export async function listAdminBroadcasts() {
  const client = db();
  const [notifRes, tutorsRes, studentsRes] = await Promise.all([
    client.from('notifications').select('user_role, title, body, link, created_at').in('user_role', ['TUTOR', 'STUDENT']).order('created_at', { ascending: false }).limit(4000),
    client.from('tutors').select('id, is_hidden'),
    client.from('student_profiles').select('id').eq('status', 'ACTIVE'),
  ]);
  if (notifRes.error) throw new HttpError(500, notifRes.error.message);
  const totalTutors = (tutorsRes.data || []).filter((t: any) => !t.is_hidden).length;
  const totalStudents = (studentsRes.data || []).length;
  const map = new Map<string, any>();
  for (const n of notifRes.data || []) {
    const key = `${n.title}|${n.body || ''}|${n.link || ''}|${String(n.created_at || '').slice(0, 19)}`;
    let item = map.get(key);
    if (!item) {
      item = { key, title: n.title, body: n.body || '', link: n.link || '', createdAt: n.created_at, tutors: 0, students: 0 };
      map.set(key, item);
    }
    if (n.user_role === 'TUTOR') item.tutors += 1; else item.students += 1;
  }
  return { totalTutors, totalStudents, broadcasts: Array.from(map.values()).slice(0, 40) };
}
