// All HTTP routes for the Tutor Portal, Student Portal and the new admin sections.
// Registered from serverApp.ts under /api and /.
import type { Router, Request, Response } from 'express';
import { rateLimit, getClientIp } from '../middleware/rateLimit.ts';
import { requireAdminAuth, type AuthRequest } from '../middleware/auth.ts';
import { requirePortalAuth, requireAnyAuth, type PortalRequest } from '../middleware/portalAuth.ts';
import { HttpError, getMe, lookupTutorPublic, lookupStudentPublic, registerTutorAccount, registerStudentAccount, loginPortal, createPasswordResetRequest, resetPasswordWithCode, adminGenerateResetCode, listStudentsAdmin, createStudentProfile, updateStudentProfile, assignTutorToStudent, markAttendance, getTutorAttendance, getTutorStudents, getTutorStudentRecord, getTutorDashboard, listAdminAttendance, adminCorrectAttendance, listNotifications, markNotificationRead, uploadPortalFile, getAuthorizedFile, listAdminAccounts, adminUpdateAccount, adminPortalOverview, adminBroadcastNotification, listAdminBroadcasts, db } from '../db/portalCore.ts';
import { getTutorReportContext, submitMonthlyReport, loadReportDetail, listAdminReports, adminUpdateReportStatus, listStudentReports, listTutorReportsForMonth } from '../db/portalReports.ts';
import { createHomework, listTutorHomework, submitHomework, reviewHomeworkSubmission, listStudentHomework, listAdminHomework, createAssignment, listTutorAssignments, submitAssignment, reviewAssignmentSubmission, listStudentAssignments, listAdminAssignments, createTutorTest, updateTutorTest, deleteTutorTest, listTutorTests, listStudentTests, listAdminTests, adminPublishTest, getStudentDashboard, listAdminProgress, adminGetPayroll, adminUpdatePayroll, getTutorSalary } from '../db/portalAcademics.ts';
import { generateMonthlyReportPdf } from '../services/reportPdf.ts';

type Handler = (req: any, res: Response) => Promise<any> | any;

function ah(fn: Handler) {
  return async (req: Request, res: Response) => {
    try {
      await fn(req, res);
    } catch (err: any) {
      if (res.headersSent) return;
      if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
      console.error('Portal API error:', err?.message || err);
      return res.status(500).json({ error: 'Request failed. Please check the server configuration and logs.' });
    }
  };
}

function bearer(req: Request): string {
  const h = req.headers.authorization;
  return h && h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}

export function registerPortalRoutes(router: Router): void {
  const lookupLimit = rateLimit('portal-lookup', 40, 10 * 60 * 1000);
  const registerLimit = rateLimit('portal-register', 12, 10 * 60 * 1000);
  const loginLimit = rateLimit('portal-login', 25, 10 * 60 * 1000);
  const forgotLimit = rateLimit('portal-forgot', 8, 10 * 60 * 1000);
  const uploadLimit = rateLimit('portal-upload', 60, 10 * 60 * 1000);

  // ---------------- Public portal entry points ----------------
  router.post('/portal/tutor/lookup', lookupLimit, ah(async (req, res) => {
    res.json(await lookupTutorPublic(req.body?.tutorId));
  }));
  router.post('/portal/student/lookup', lookupLimit, ah(async (req, res) => {
    res.json(await lookupStudentPublic(req.body?.studentId));
  }));
  router.post('/portal/tutor/register', registerLimit, ah(async (req, res) => {
    res.status(201).json(await registerTutorAccount(req.body || {}));
  }));
  router.post('/portal/student/register', registerLimit, ah(async (req, res) => {
    res.status(201).json(await registerStudentAccount(req.body || {}));
  }));
  router.post('/portal/:role/login', loginLimit, ah(async (req, res) => {
    const session = await loginPortal(req.params.role, req.body?.identifier, req.body?.password);
    // Token creation is done here so the password logic never leaves the server.
    const { createPortalToken } = await import('../services/portalAuth.ts');
    const token = createPortalToken({ accountId: session.accountId, role: session.role, linkedId: session.linkedId });
    res.json({ ok: true, token, role: session.role, linkedId: session.linkedId, email: session.email });
  }));
  router.post('/portal/forgot-password', forgotLimit, ah(async (req, res) => {
    res.json(await createPasswordResetRequest(req.body?.role, req.body?.identifier, req.body?.note));
  }));
  router.post('/portal/reset-password', forgotLimit, ah(async (req, res) => {
    res.json(await resetPasswordWithCode(req.body || {}));
  }));

  // ---------------- Shared authenticated portal routes ----------------
  router.get('/portal/auth/me', requirePortalAuth(), ah(async (req: PortalRequest, res) => {
    res.json(await getMe(req.portal!));
  }));

  router.post('/portal/files', requirePortalAuth(), uploadLimit, ah(async (req: PortalRequest, res) => {
    res.status(201).json(await uploadPortalFile(req.portal!, req.body || {}));
  }));

  router.get('/portal/files/:id', requireAnyAuth, ah(async (req: PortalRequest, res) => {
    const file = await getAuthorizedFile(req.params.id, req.anyAuth!);
    const client = db();
    const { data, error } = await client.storage.from(file.bucket).download(file.storage_path);
    if (error || !data) return res.status(404).json({ error: 'File not found in private storage.' });
    const buffer = Buffer.from(await data.arrayBuffer());
    const download = req.query.download === '1';
    const safeName = String(file.original_name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Type', file.mime_type || data.type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `${download ? 'attachment' : 'inline'}; filename="${safeName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'");
    res.setHeader('Cache-Control', 'private, no-cache, no-store, must-revalidate');
    return res.send(buffer);
  }));

  router.get('/portal/notifications', requirePortalAuth(), ah(async (req: PortalRequest, res) => {
    res.json(await listNotifications(req.portal!.role, req.portal!.linkedId));
  }));
  router.patch('/portal/notifications/:id/read', requirePortalAuth(), ah(async (req: PortalRequest, res) => {
    res.json(await markNotificationRead(req.portal!.role, req.portal!.linkedId, req.params.id));
  }));

  // Monthly report PDF (tutor: own report; student: own APPROVED report only; admin: any).
  router.get('/portal/monthly-reports/:id/pdf', requireAnyAuth, ah(async (req: PortalRequest, res) => {
    const detail = await loadReportDetail(req.params.id);
    const auth = req.anyAuth!;
    if (auth.kind === 'TUTOR' && detail.tutorId !== auth.linkedId) throw new HttpError(403, 'This report belongs to another tutor.');
    if (auth.kind === 'STUDENT' && (detail.studentId !== auth.linkedId || detail.status !== 'APPROVED')) throw new HttpError(403, 'Only your approved monthly reports can be downloaded.');
    const pdf = await generateMonthlyReportPdf(detail);
    const safeName = `Tuition-Wallah-${detail.studentId}-${detail.monthName}-${detail.year}.pdf`.replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    return res.send(Buffer.from(pdf));
  }));

  // ---------------- Tutor portal ----------------
  router.get('/tutor/me', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.json(await getMe(req.portal!));
  }));
  router.get('/tutor/dashboard', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.json(await getTutorDashboard(req.portal!.linkedId));
  }));
  router.get('/tutor/students', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.json(await getTutorStudents(req.portal!.linkedId));
  }));
  router.get('/tutor/students/:id/record', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.json(await getTutorStudentRecord(req.portal!.linkedId, req.params.id, req.query));
  }));
  router.get('/tutor/attendance', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.json(await getTutorAttendance(req.portal!.linkedId, req.query));
  }));
  router.post('/tutor/attendance', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.status(201).json(await markAttendance(req.portal!, req.body || {}));
  }));
  router.get('/tutor/monthly-reports/context', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.json(await getTutorReportContext(req.portal!.linkedId, req.query));
  }));
  router.post('/tutor/monthly-reports', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.status(201).json(await submitMonthlyReport(req.portal!, req.body || {}));
  }));

  router.get('/tutor/homework', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.json(await listTutorHomework(req.portal!.linkedId));
  }));
  router.post('/tutor/homework', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.status(201).json(await createHomework(req.portal!, req.body || {}));
  }));
  router.patch('/tutor/homework/submissions/:id', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.json(await reviewHomeworkSubmission(req.portal!, req.params.id, req.body || {}));
  }));
  router.get('/tutor/assignments', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.json(await listTutorAssignments(req.portal!.linkedId));
  }));
  router.post('/tutor/assignments', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.status(201).json(await createAssignment(req.portal!, req.body || {}));
  }));
  router.patch('/tutor/assignments/submissions/:id', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.json(await reviewAssignmentSubmission(req.portal!, req.params.id, req.body || {}));
  }));

  router.get('/tutor/tests', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.json(await listTutorTests(req.portal!.linkedId));
  }));
  router.post('/tutor/tests', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.status(201).json(await createTutorTest(req.portal!, req.body || {}));
  }));
  router.patch('/tutor/tests/:id', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.json(await updateTutorTest(req.portal!, req.params.id, req.body || {}));
  }));
  router.delete('/tutor/tests/:id', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.json(await deleteTutorTest(req.portal!, req.params.id));
  }));
  router.get('/tutor/salary', requirePortalAuth('TUTOR'), ah(async (req: PortalRequest, res) => {
    res.json(await getTutorSalary(req.portal!.linkedId, req.query));
  }));

  // ---------------- Student portal ----------------
  router.get('/student/dashboard', requirePortalAuth('STUDENT'), ah(async (req: PortalRequest, res) => {
    res.json(await getStudentDashboard(req.portal!.linkedId));
  }));
  router.get('/student/attendance', requirePortalAuth('STUDENT'), ah(async (req: PortalRequest, res) => {
    res.json(await getTutorAttendanceForStudent(req.portal!.linkedId, req.query));
  }));
  router.get('/student/homework', requirePortalAuth('STUDENT'), ah(async (req: PortalRequest, res) => {
    res.json(await listStudentHomework(req.portal!.linkedId));
  }));
  router.post('/student/homework/:id/submissions', requirePortalAuth('STUDENT'), ah(async (req: PortalRequest, res) => {
    res.status(201).json(await submitHomework(req.portal!, req.params.id, req.body || {}));
  }));
  router.get('/student/assignments', requirePortalAuth('STUDENT'), ah(async (req: PortalRequest, res) => {
    res.json(await listStudentAssignments(req.portal!.linkedId));
  }));
  router.post('/student/assignments/:id/submissions', requirePortalAuth('STUDENT'), ah(async (req: PortalRequest, res) => {
    res.status(201).json(await submitAssignment(req.portal!, req.params.id, req.body || {}));
  }));
  router.get('/student/tests', requirePortalAuth('STUDENT'), ah(async (req: PortalRequest, res) => {
    res.json(await listStudentTests(req.portal!.linkedId));
  }));
  router.get('/student/monthly-reports', requirePortalAuth('STUDENT'), ah(async (req: PortalRequest, res) => {
    res.json(await listStudentReports(req.portal!.linkedId));
  }));
  router.get('/student/monthly-reports/:id', requirePortalAuth('STUDENT'), ah(async (req: PortalRequest, res) => {
    const detail = await loadReportDetail(req.params.id);
    if (detail.studentId !== req.portal!.linkedId || detail.status !== 'APPROVED') throw new HttpError(403, 'You can view only your own approved monthly reports.');
    res.json(detail);
  }));

  // ---------------- Admin: portal management ----------------
  router.get('/admin/portal/overview', requireAdminAuth, ah(async (_req, res) => {
    res.json(await adminPortalOverview());
  }));

  router.get('/admin/notifications', requireAdminAuth, ah(async (_req, res) => {
    res.json(await listAdminBroadcasts());
  }));
  router.post('/admin/notifications/broadcast', requireAdminAuth, ah(async (req: AuthRequest, res) => {
    res.status(201).json(await adminBroadcastNotification(req.user?.email || req.user?.uid || 'admin', req.body || {}, getClientIp(req)));
  }));

  router.get('/admin/students', requireAdminAuth, ah(async (_req, res) => {
    res.json(await listStudentsAdmin());
  }));
  router.post('/admin/students', requireAdminAuth, ah(async (req: AuthRequest, res) => {
    res.status(201).json(await createStudentProfile(req.user?.email || req.user?.uid || 'admin', req.body || {}));
  }));
  router.patch('/admin/students/:id', requireAdminAuth, ah(async (req: AuthRequest, res) => {
    res.json(await updateStudentProfile(req.user?.email || req.user?.uid || 'admin', req.params.id, req.body || {}));
  }));
  router.post('/admin/tutor-assignments', requireAdminAuth, ah(async (req: AuthRequest, res) => {
    res.status(201).json(await assignTutorToStudent(req.user?.email || req.user?.uid || 'admin', req.body?.tutorId, req.body?.studentId));
  }));

  router.get('/admin/accounts', requireAdminAuth, ah(async (_req, res) => {
    res.json(await listAdminAccounts());
  }));
  router.patch('/admin/accounts/:id', requireAdminAuth, ah(async (req: AuthRequest, res) => {
    res.json(await adminUpdateAccount(req.user?.email || req.user?.uid || 'admin', req.params.id, req.body || {}, getClientIp(req)));
  }));
  router.post('/admin/accounts/:id/reset-code', requireAdminAuth, ah(async (req: AuthRequest, res) => {
    res.json(await adminGenerateResetCode(req.user?.email || req.user?.uid || 'admin', req.params.id, getClientIp(req)));
  }));

  router.get('/admin/attendance', requireAdminAuth, ah(async (req, res) => {
    res.json(await listAdminAttendance(req.query));
  }));
  router.patch('/admin/attendance/:id', requireAdminAuth, ah(async (req: AuthRequest, res) => {
    res.json(await adminCorrectAttendance(req.user?.email || req.user?.uid || 'admin', req.params.id, req.body || {}, getClientIp(req)));
  }));

  router.get('/admin/monthly-reports', requireAdminAuth, ah(async (req, res) => {
    res.json(await listAdminReports(req.query));
  }));
  router.get('/admin/monthly-reports/:id', requireAdminAuth, ah(async (req, res) => {
    res.json(await loadReportDetail(req.params.id));
  }));
  router.patch('/admin/monthly-reports/:id/status', requireAdminAuth, ah(async (req: AuthRequest, res) => {
    res.json(await adminUpdateReportStatus(req.user?.email || req.user?.uid || 'admin', req.params.id, req.body || {}, getClientIp(req)));
  }));

  router.get('/admin/homework', requireAdminAuth, ah(async (_req, res) => {
    res.json(await listAdminHomework());
  }));
  router.get('/admin/assignments', requireAdminAuth, ah(async (_req, res) => {
    res.json(await listAdminAssignments());
  }));
  router.get('/admin/tests', requireAdminAuth, ah(async (_req, res) => {
    res.json(await listAdminTests());
  }));
  router.patch('/admin/tests/:id/publish', requireAdminAuth, ah(async (req: AuthRequest, res) => {
    res.json(await adminPublishTest(req.user?.email || req.user?.uid || 'admin', req.params.id, req.body || {}, getClientIp(req)));
  }));

  router.get('/admin/progress', requireAdminAuth, ah(async (_req, res) => {
    res.json(await listAdminProgress());
  }));
  router.get('/admin/payroll', requireAdminAuth, ah(async (req, res) => {
    res.json(await adminGetPayroll(req.query));
  }));
  router.patch('/admin/payroll', requireAdminAuth, ah(async (req: AuthRequest, res) => {
    res.json(await adminUpdatePayroll(req.user?.email || req.user?.uid || 'admin', req.body || {}, getClientIp(req)));
  }));
}

/** Student attendance history: own records only, with monthly summary. */
async function getTutorAttendanceForStudent(studentId: string, query: any) {
  const client = db();
  const now = new Date();
  const ist = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (t: string) => ist.find((p) => p.type === t)?.value || '';
  const istYear = parseInt(get('year'), 10);
  const istMonth = parseInt(get('month'), 10);
  const month = query?.month ? Number(query.month) : istMonth;
  const year = query?.year ? Number(query.year) : istYear;
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2020 || year > 2100) throw new HttpError(400, 'Invalid month or year.');
  const start = `${year}-${String(month).padStart(2, '0')}-01`;
  const ny = month === 12 ? year + 1 : year;
  const nm = month === 12 ? 1 : month + 1;
  const end = `${ny}-${String(nm).padStart(2, '0')}-01`;
  const { data, error } = await client.from('attendance_records').select('*').eq('student_id', studentId).gte('attendance_date', start).lt('attendance_date', end).order('attendance_date', { ascending: true });
  if (error) throw new HttpError(500, error.message);
  const records = data || [];
  const present = records.filter((r: any) => r.status === 'PRESENT').length;
  const notHeld = records.filter((r: any) => r.status === 'CLASS_NOT_HELD').length;
  const totalMarked = present + notHeld;
  return {
    month, year, records,
    summary: { presentDays: present, notHeldDays: notHeld, absentDays: notHeld, totalClassesCompleted: present, totalMarked, attendancePercentage: totalMarked ? Math.round((present / totalMarked) * 100) : 0 },
  };
}
