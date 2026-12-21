// Homework, assignments, tests/results, student dashboard, progress overview and salary payments.
import {
  db, HttpError, nowIso, istNow, parsePeriod, monthRange, text, normalId, optionalDate,
  getStudentProfile, getTutorRow, assertTutorAssigned, notify, audit, summarizeAttendance,
  MONTH_NAMES, type PortalAuth,
} from './portalCore.ts';
import { listTutorReportsForMonth } from './portalReports.ts';

async function validateOwnedFile(
  fileIdInput: unknown,
  ownerRole: 'TUTOR' | 'STUDENT',
  ownerId: string,
  purpose: string,
  opts: { usedTable?: string; usedColumn?: string; allowId?: string } = {},
) {
  const fileId = text(fileIdInput, 60, 'File ID', true);
  const client = db();
  const { data: file, error } = await client.from('portal_files').select('*').eq('id', fileId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!file) throw new HttpError(400, 'Uploaded file was not found. Please upload it again.');
  if (file.owner_role !== ownerRole || file.owner_id !== ownerId) throw new HttpError(403, 'This file does not belong to you.');
  if (file.purpose !== purpose) throw new HttpError(400, 'This file was uploaded for a different purpose.');
  if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.mime_type)) throw new HttpError(400, 'Only PDF, JPG, PNG or WEBP files are accepted.');
  if (opts.usedTable && opts.usedColumn) {
    let q = client.from(opts.usedTable).select('id').eq(opts.usedColumn, fileId);
    if (opts.allowId) q = q.neq('id', opts.allowId);
    const { data: used } = await q.limit(1);
    if ((used || []).length > 0) throw new HttpError(409, 'This file is already attached to another record. Upload it again.');
  }
  return file;
}

async function attachmentMeta(fileId: string | null) {
  if (!fileId) return null;
  const { data } = await db().from('portal_files').select('id, original_name, mime_type, size_bytes').eq('id', fileId).maybeSingle();
  return data ? { fileId: data.id, originalName: data.original_name, mimeType: data.mime_type, sizeBytes: data.size_bytes } : null;
}

async function fileMetaMap(ids: (string | null | undefined)[]) {
  const clean = Array.from(new Set(ids.filter(Boolean))) as string[];
  const map = new Map<string, any>();
  if (clean.length === 0) return map;
  const { data } = await db().from('portal_files').select('id, original_name, mime_type, size_bytes').in('id', clean);
  for (const f of data || []) map.set(f.id, { fileId: f.id, originalName: f.original_name, mimeType: f.mime_type, sizeBytes: f.size_bytes });
  return map;
}

// ======================================================
// HOMEWORK
// ======================================================

export async function createHomework(auth: PortalAuth, body: any) {
  const client = db();
  const studentId = normalId(body?.studentId, 'Student ID');
  await assertTutorAssigned(auth.linkedId, studentId);
  const title = text(body?.title, 160, 'Homework title', true);
  const subject = text(body?.subject, 80, 'Subject', true);
  const description = text(body?.description, 3000, 'Description');
  const dueDate = optionalDate(body?.dueDate, 'Due date');
  if (!dueDate) throw new HttpError(400, 'Due date is required.');
  const attachment = body?.fileId ? await validateOwnedFile(body.fileId, 'TUTOR', auth.linkedId, 'homework_attachment', { usedTable: 'homework', usedColumn: 'attachment_file_id' }) : null;
  const { data, error } = await client.from('homework').insert({
    tutor_id: auth.linkedId, student_id: studentId, title, subject, description: description || null, due_date: dueDate,
    attachment_file_id: attachment?.id || null, status: 'PUBLISHED',
  }).select('*').single();
  if (error) throw new HttpError(500, error.message);
  await notify('STUDENT', studentId, 'New homework assigned', `${subject}: ${title}. Due ${dueDate}.`);
  await audit('TUTOR', auth.linkedId, 'HOMEWORK_CREATED', 'homework', data.id, { studentId, title, subject, dueDate });
  return { ...data, attachment: attachment ? { fileId: attachment.id, originalName: attachment.original_name, mimeType: attachment.mime_type, sizeBytes: attachment.size_bytes } : null, submission: null };
}

export async function listTutorHomework(tutorId: string) {
  const client = db();
  const { data, error } = await client.from('homework').select('*').eq('tutor_id', tutorId).order('created_at', { ascending: false }).limit(300);
  if (error) throw new HttpError(500, error.message);
  const rows = data || [];
  const ids = rows.map((r: any) => r.id);
  const [subsRes, profilesRes] = await Promise.all([
    ids.length ? client.from('homework_submissions').select('*').in('homework_id', ids) : Promise.resolve({ data: [] } as any),
    client.from('student_profiles').select('id, student_name, req_code, guardian_name, guardian_mobile').in('id', [...new Set(rows.map((r: any) => r.student_id))]),
  ]);
  const subMap = new Map((subsRes.data || []).map((s: any) => [s.homework_id, s]));
  const pMap = new Map<string, any>((profilesRes.data || []).map((p: any) => [p.id, p]));
  const files = await fileMetaMap([...rows.map((r: any) => r.attachment_file_id), ...(subsRes.data || []).map((s: any) => s.file_id)]);
  return rows.map((r: any) => {
    const s: any = subMap.get(r.id) || null;
    return {
      ...r, studentName: pMap.get(r.student_id)?.student_name || r.student_id, reqCode: pMap.get(r.student_id)?.req_code || r.student_id,
      guardianName: pMap.get(r.student_id)?.guardian_name || '', guardianMobile: pMap.get(r.student_id)?.guardian_mobile || '',
      attachment: r.attachment_file_id ? files.get(r.attachment_file_id) || null : null,
      submission: s ? { ...s, file: files.get(s.file_id) || null } : null,
    };
  });
}

export async function submitHomework(auth: PortalAuth, homeworkId: string, body: any) {
  const client = db();
  const { data: hw, error } = await client.from('homework').select('*').eq('id', homeworkId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!hw || hw.student_id !== auth.linkedId || hw.status !== 'PUBLISHED') throw new HttpError(404, 'Homework not found.');
  const note = text(body?.note, 1000, 'Note');
  const { data: existing } = await client.from('homework_submissions').select('*').eq('homework_id', homeworkId).maybeSingle();
  if (existing?.status === 'COMPLETED') throw new HttpError(409, 'This homework is already marked completed and cannot be changed.');
  const file = await validateOwnedFile(body?.fileId, 'STUDENT', auth.linkedId, 'homework_submission', {
    usedTable: 'homework_submissions', usedColumn: 'file_id', allowId: existing?.id,
  });
  const now = nowIso();
  let sub: any;
  if (existing) {
    const { data, error: upErr } = await client.from('homework_submissions').update({
      file_id: file.id, note: note || null, status: 'SUBMITTED', tutor_feedback: null, reviewed_at: null, submitted_at: now,
    }).eq('id', existing.id).select('*').single();
    if (upErr) throw new HttpError(500, upErr.message);
    sub = data;
  } else {
    const { data, error: insErr } = await client.from('homework_submissions').insert({
      homework_id: homeworkId, student_id: auth.linkedId, file_id: file.id, note: note || null, status: 'SUBMITTED',
    }).select('*').single();
    if (insErr) {
      if (insErr.code === '23505') throw new HttpError(409, 'Homework was already submitted. Reload and try again.');
      throw new HttpError(500, insErr.message);
    }
    sub = data;
  }
  await notify('TUTOR', hw.tutor_id, 'Homework submitted', `${auth.linkedId} submitted "${hw.title}".`);
  await audit('STUDENT', auth.linkedId, 'HOMEWORK_SUBMITTED', 'homework_submissions', sub.id, { homeworkId });
  return { ...sub, file: { fileId: file.id, originalName: file.original_name, mimeType: file.mime_type, sizeBytes: file.size_bytes } };
}

export async function reviewHomeworkSubmission(auth: PortalAuth, submissionId: string, body: any) {
  const client = db();
  const { data: sub, error } = await client.from('homework_submissions').select('*').eq('id', submissionId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!sub) throw new HttpError(404, 'Submission not found.');
  const { data: hw } = await client.from('homework').select('*').eq('id', sub.homework_id).maybeSingle();
  if (!hw || hw.tutor_id !== auth.linkedId) throw new HttpError(403, 'This submission is not for your student.');
  const status = String(body?.status || '');
  if (!['COMPLETED', 'CORRECTION_REQUIRED'].includes(status)) throw new HttpError(400, 'Review status must be COMPLETED or CORRECTION_REQUIRED.');
  const feedback = text(body?.feedback, 1500, 'Feedback');
  if (status === 'CORRECTION_REQUIRED' && feedback.length < 3) throw new HttpError(400, 'Please give feedback explaining what correction is needed.');
  const { data, error: upErr } = await client.from('homework_submissions').update({
    status, tutor_feedback: feedback || null, reviewed_at: nowIso(),
  }).eq('id', submissionId).select('*').single();
  if (upErr) throw new HttpError(500, upErr.message);
  await notify('STUDENT', sub.student_id, status === 'COMPLETED' ? 'Homework completed' : 'Homework correction requested', `${hw.title}: ${feedback || 'Reviewed by your tutor.'}`);
  await audit('TUTOR', auth.linkedId, 'HOMEWORK_REVIEWED', 'homework_submissions', submissionId, { status, feedback });
  return data;
}

export async function listStudentHomework(studentId: string) {
  const client = db();
  const [hwRes, subsRes] = await Promise.all([
    client.from('homework').select('*').eq('student_id', studentId).eq('status', 'PUBLISHED').order('created_at', { ascending: false }).limit(300),
    client.from('homework_submissions').select('*').eq('student_id', studentId),
  ]);
  if (hwRes.error) throw new HttpError(500, hwRes.error.message);
  if (subsRes.error) throw new HttpError(500, subsRes.error.message);
  const subMap = new Map((subsRes.data || []).map((s: any) => [s.homework_id, s]));
  const files = await fileMetaMap([...(hwRes.data || []).map((h: any) => h.attachment_file_id), ...(subsRes.data || []).map((s: any) => s.file_id)]);
  return (hwRes.data || []).map((h: any) => {
    const s: any = subMap.get(h.id) || null;
    return {
      ...h, attachment: h.attachment_file_id ? files.get(h.attachment_file_id) || null : null,
      submission: s ? { ...s, file: files.get(s.file_id) || null } : null,
    };
  });
}

export async function listAdminHomework() {
  const client = db();
  const [hwRes, subsRes, pRes] = await Promise.all([
    client.from('homework').select('*').order('created_at', { ascending: false }).limit(500),
    client.from('homework_submissions').select('*'),
    client.from('student_profiles').select('id, student_name, req_code'),
  ]);
  for (const r of [hwRes, subsRes, pRes]) if (r.error) throw new HttpError(500, r.error.message);
  const subMap = new Map((subsRes.data || []).map((s: any) => [s.homework_id, s]));
  const pMap = new Map<string, any>((pRes.data || []).map((p: any) => [p.id, p]));
  return (hwRes.data || []).map((h: any) => ({
    ...h, studentName: pMap.get(h.student_id)?.student_name || h.student_id, reqCode: pMap.get(h.student_id)?.req_code || h.student_id,
    submission: subMap.get(h.id) || null,
  }));
}

// ======================================================
// ASSIGNMENTS
// ======================================================

export async function createAssignment(auth: PortalAuth, body: any) {
  const client = db();
  const studentId = normalId(body?.studentId, 'Student ID');
  await assertTutorAssigned(auth.linkedId, studentId);
  const title = text(body?.title, 160, 'Assignment title', true);
  const subject = text(body?.subject, 80, 'Subject', true);
  const instructions = text(body?.instructions, 3000, 'Instructions');
  const dueDate = optionalDate(body?.dueDate, 'Deadline');
  if (!dueDate) throw new HttpError(400, 'Deadline is required.');
  const attachment = body?.fileId ? await validateOwnedFile(body.fileId, 'TUTOR', auth.linkedId, 'assignment_attachment', { usedTable: 'assignments', usedColumn: 'attachment_file_id' }) : null;
  const { data, error } = await client.from('assignments').insert({
    tutor_id: auth.linkedId, student_id: studentId, title, subject, instructions: instructions || null, due_date: dueDate,
    attachment_file_id: attachment?.id || null, status: 'PUBLISHED',
  }).select('*').single();
  if (error) throw new HttpError(500, error.message);
  await notify('STUDENT', studentId, 'New assignment assigned', `${subject}: ${title}. Deadline ${dueDate}.`);
  await audit('TUTOR', auth.linkedId, 'ASSIGNMENT_CREATED', 'assignments', data.id, { studentId, title, subject, dueDate });
  return { ...data, attachment: attachment ? { fileId: attachment.id, originalName: attachment.original_name, mimeType: attachment.mime_type, sizeBytes: attachment.size_bytes } : null, submission: null };
}

export async function listTutorAssignments(tutorId: string) {
  const client = db();
  const { data, error } = await client.from('assignments').select('*').eq('tutor_id', tutorId).order('created_at', { ascending: false }).limit(300);
  if (error) throw new HttpError(500, error.message);
  const rows = data || [];
  const ids = rows.map((r: any) => r.id);
  const [subsRes, profilesRes] = await Promise.all([
    ids.length ? client.from('assignment_submissions').select('*').in('assignment_id', ids) : Promise.resolve({ data: [] } as any),
    client.from('student_profiles').select('id, student_name, req_code'),
  ]);
  const subMap = new Map((subsRes.data || []).map((s: any) => [s.assignment_id, s]));
  const pMap = new Map<string, any>((profilesRes.data || []).map((p: any) => [p.id, p]));
  const files = await fileMetaMap([...rows.map((r: any) => r.attachment_file_id), ...(subsRes.data || []).map((s: any) => s.file_id)]);
  return rows.map((r: any) => {
    const s: any = subMap.get(r.id) || null;
    return {
      ...r, studentName: pMap.get(r.student_id)?.student_name || r.student_id, reqCode: pMap.get(r.student_id)?.req_code || r.student_id,
      attachment: r.attachment_file_id ? files.get(r.attachment_file_id) || null : null,
      submission: s ? { ...s, file: files.get(s.file_id) || null } : null,
    };
  });
}

export async function submitAssignment(auth: PortalAuth, assignmentId: string, body: any) {
  const client = db();
  const { data: asg, error } = await client.from('assignments').select('*').eq('id', assignmentId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!asg || asg.student_id !== auth.linkedId || asg.status !== 'PUBLISHED') throw new HttpError(404, 'Assignment not found.');
  const note = text(body?.note, 1000, 'Note');
  const { data: existing } = await client.from('assignment_submissions').select('*').eq('assignment_id', assignmentId).maybeSingle();
  if (existing?.status === 'COMPLETED') throw new HttpError(409, 'This assignment is already marked completed and cannot be changed.');
  const file = await validateOwnedFile(body?.fileId, 'STUDENT', auth.linkedId, 'assignment_submission', {
    usedTable: 'assignment_submissions', usedColumn: 'file_id', allowId: existing?.id,
  });
  const now = nowIso();
  let sub: any;
  if (existing) {
    const { data, error: upErr } = await client.from('assignment_submissions').update({
      file_id: file.id, note: note || null, status: 'SUBMITTED', tutor_feedback: null, reviewed_at: null, submitted_at: now,
    }).eq('id', existing.id).select('*').single();
    if (upErr) throw new HttpError(500, upErr.message);
    sub = data;
  } else {
    const { data, error: insErr } = await client.from('assignment_submissions').insert({
      assignment_id: assignmentId, student_id: auth.linkedId, file_id: file.id, note: note || null, status: 'SUBMITTED',
    }).select('*').single();
    if (insErr) throw new HttpError(500, insErr.message);
    sub = data;
  }
  await notify('TUTOR', asg.tutor_id, 'Assignment submitted', `${auth.linkedId} submitted "${asg.title}".`);
  await audit('STUDENT', auth.linkedId, 'ASSIGNMENT_SUBMITTED', 'assignment_submissions', sub.id, { assignmentId });
  return { ...sub, file: { fileId: file.id, originalName: file.original_name, mimeType: file.mime_type, sizeBytes: file.size_bytes } };
}

export async function reviewAssignmentSubmission(auth: PortalAuth, submissionId: string, body: any) {
  const client = db();
  const { data: sub, error } = await client.from('assignment_submissions').select('*').eq('id', submissionId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!sub) throw new HttpError(404, 'Submission not found.');
  const { data: asg } = await client.from('assignments').select('*').eq('id', sub.assignment_id).maybeSingle();
  if (!asg || asg.tutor_id !== auth.linkedId) throw new HttpError(403, 'This submission is not for your student.');
  const status = String(body?.status || '');
  if (!['COMPLETED', 'CORRECTION_REQUIRED'].includes(status)) throw new HttpError(400, 'Review status must be COMPLETED or CORRECTION_REQUIRED.');
  const feedback = text(body?.feedback, 1500, 'Feedback');
  if (status === 'CORRECTION_REQUIRED' && feedback.length < 3) throw new HttpError(400, 'Please give feedback explaining what correction is needed.');
  const { data, error: upErr } = await client.from('assignment_submissions').update({
    status, tutor_feedback: feedback || null, reviewed_at: nowIso(),
  }).eq('id', submissionId).select('*').single();
  if (upErr) throw new HttpError(500, upErr.message);
  await notify('STUDENT', sub.student_id, status === 'COMPLETED' ? 'Assignment completed' : 'Assignment correction requested', `${asg.title}: ${feedback || 'Reviewed by your tutor.'}`);
  await audit('TUTOR', auth.linkedId, 'ASSIGNMENT_REVIEWED', 'assignment_submissions', submissionId, { status, feedback });
  return data;
}

export async function listStudentAssignments(studentId: string) {
  const client = db();
  const [asgRes, subsRes] = await Promise.all([
    client.from('assignments').select('*').eq('student_id', studentId).eq('status', 'PUBLISHED').order('created_at', { ascending: false }).limit(300),
    client.from('assignment_submissions').select('*').eq('student_id', studentId),
  ]);
  if (asgRes.error) throw new HttpError(500, asgRes.error.message);
  if (subsRes.error) throw new HttpError(500, subsRes.error.message);
  const subMap = new Map((subsRes.data || []).map((s: any) => [s.assignment_id, s]));
  const files = await fileMetaMap([...(asgRes.data || []).map((a: any) => a.attachment_file_id), ...(subsRes.data || []).map((s: any) => s.file_id)]);
  return (asgRes.data || []).map((a: any) => {
    const s: any = subMap.get(a.id) || null;
    return {
      ...a, attachment: a.attachment_file_id ? files.get(a.attachment_file_id) || null : null,
      submission: s ? { ...s, file: files.get(s.file_id) || null } : null,
    };
  });
}

export async function listAdminAssignments() {
  const client = db();
  const [asgRes, subsRes, pRes] = await Promise.all([
    client.from('assignments').select('*').order('created_at', { ascending: false }).limit(500),
    client.from('assignment_submissions').select('*'),
    client.from('student_profiles').select('id, student_name, req_code'),
  ]);
  for (const r of [asgRes, subsRes, pRes]) if (r.error) throw new HttpError(500, r.error.message);
  const subMap = new Map((subsRes.data || []).map((s: any) => [s.assignment_id, s]));
  const pMap = new Map<string, any>((pRes.data || []).map((p: any) => [p.id, p]));
  return (asgRes.data || []).map((a: any) => ({
    ...a, studentName: pMap.get(a.student_id)?.student_name || a.student_id, reqCode: pMap.get(a.student_id)?.req_code || a.student_id,
    submission: subMap.get(a.id) || null,
  }));
}

// ======================================================
// TESTS & RESULTS
// ======================================================

function mapTestWithResult(t: any, r: any) {
  const max = Number(t.max_marks || 0);
  const marks = r ? Number(r.marks_obtained || 0) : 0;
  return {
    id: t.id, tutorId: t.tutor_id, studentId: t.student_id, title: t.title, testDate: t.test_date, subject: t.subject,
    chapter: t.chapter || '', maxMarks: max, marksObtained: r ? marks : null,
    percentage: r && max > 0 ? Math.round((marks / max) * 10000) / 100 : null,
    gradeRemarks: r?.grade_remarks || '', tutorFeedback: r?.tutor_feedback || '',
    published: !!t.published, publishedAt: t.published_at || null,
    syllabusCoverage: r?.syllabus_coverage || '', conceptualClarity: r?.conceptual_clarity || '',
    homeworkPerformance: r?.homework_performance || '', keyStrengths: r?.key_strengths || '',
    weakAreas: r?.weak_areas || '', improvementPlan: r?.improvement_plan || '',
    createdAt: t.created_at, updatedAt: t.updated_at,
  };
}

function testResultPayload(body: any, maxMarks: number) {
  const marks = Number(body?.marksObtained);
  if (!Number.isFinite(maxMarks) || maxMarks <= 0) throw new HttpError(400, 'Maximum marks must be greater than 0.');
  if (!Number.isFinite(marks) || marks < 0) throw new HttpError(400, 'Marks obtained must be 0 or more.');
  if (marks > maxMarks) throw new HttpError(400, 'Marks obtained cannot be greater than maximum marks.');
  return {
    marks_obtained: marks,
    grade_remarks: text(body?.gradeRemarks, 200, 'Grade / remarks') || null,
    tutor_feedback: text(body?.tutorFeedback, 1500, 'Tutor feedback') || null,
    syllabus_coverage: text(body?.syllabusCoverage, 1500, 'Syllabus coverage') || null,
    conceptual_clarity: text(body?.conceptualClarity, 1500, 'Conceptual clarity') || null,
    homework_performance: text(body?.homeworkPerformance, 1500, 'Homework performance') || null,
    key_strengths: text(body?.keyStrengths, 1500, 'Key strengths') || null,
    weak_areas: text(body?.weakAreas, 1500, 'Weak areas') || null,
    improvement_plan: text(body?.improvementPlan, 1500, 'Improvement plan') || null,
  };
}

export async function createTutorTest(auth: PortalAuth, body: any) {
  const client = db();
  const studentId = normalId(body?.studentId, 'Student ID');
  await assertTutorAssigned(auth.linkedId, studentId);
  const title = text(body?.title, 160, 'Test name', true);
  const testDate = optionalDate(body?.testDate, 'Test date');
  if (!testDate) throw new HttpError(400, 'Test date is required.');
  const subject = text(body?.subject, 80, 'Subject', true);
  const chapter = text(body?.chapter, 200, 'Chapter / topic');
  const maxMarks = Number(body?.maxMarks);
  const result = testResultPayload(body, maxMarks);
  const { data: test, error } = await client.from('tests').insert({
    tutor_id: auth.linkedId, student_id: studentId, title, test_date: testDate, subject, chapter: chapter || null, max_marks: maxMarks, published: false,
  }).select('*').single();
  if (error) throw new HttpError(500, error.message);
  const { data: res, error: rErr } = await client.from('test_results').insert({ ...result, test_id: test.id, student_id: studentId }).select('*').single();
  if (rErr) {
    await client.from('tests').delete().eq('id', test.id);
    throw new HttpError(500, rErr.message);
  }
  await audit('TUTOR', auth.linkedId, 'TEST_CREATED', 'tests', test.id, { studentId, title, subject, maxMarks, marks: result.marks_obtained });
  return mapTestWithResult(test, res);
}

export async function updateTutorTest(auth: PortalAuth, testId: string, body: any) {
  const client = db();
  const { data: test, error } = await client.from('tests').select('*').eq('id', testId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!test || test.tutor_id !== auth.linkedId) throw new HttpError(404, 'Test not found.');
  if (test.published) throw new HttpError(409, 'This result is already published. Ask the admin to unpublish it before editing.');
  const title = body?.title !== undefined ? text(body.title, 160, 'Test name', true) : test.title;
  const testDate = body?.testDate !== undefined ? optionalDate(body.testDate, 'Test date') : test.test_date;
  if (!testDate) throw new HttpError(400, 'Test date is required.');
  const subject = body?.subject !== undefined ? text(body.subject, 80, 'Subject', true) : test.subject;
  const chapter = body?.chapter !== undefined ? text(body.chapter, 200, 'Chapter / topic') : (test.chapter || '');
  const maxMarks = body?.maxMarks !== undefined ? Number(body.maxMarks) : Number(test.max_marks);
  const { data: oldResult } = await client.from('test_results').select('*').eq('test_id', testId).maybeSingle();
  const mergedBody = {
    marksObtained: body?.marksObtained !== undefined ? body.marksObtained : oldResult?.marks_obtained,
    gradeRemarks: body?.gradeRemarks !== undefined ? body.gradeRemarks : oldResult?.grade_remarks,
    tutorFeedback: body?.tutorFeedback !== undefined ? body.tutorFeedback : oldResult?.tutor_feedback,
    syllabusCoverage: body?.syllabusCoverage !== undefined ? body.syllabusCoverage : oldResult?.syllabus_coverage,
    conceptualClarity: body?.conceptualClarity !== undefined ? body.conceptualClarity : oldResult?.conceptual_clarity,
    homeworkPerformance: body?.homeworkPerformance !== undefined ? body.homeworkPerformance : oldResult?.homework_performance,
    keyStrengths: body?.keyStrengths !== undefined ? body.keyStrengths : oldResult?.key_strengths,
    weakAreas: body?.weakAreas !== undefined ? body.weakAreas : oldResult?.weak_areas,
    improvementPlan: body?.improvementPlan !== undefined ? body.improvementPlan : oldResult?.improvement_plan,
  };
  const result = testResultPayload(mergedBody, maxMarks);
  const { data: updated, error: upErr } = await client.from('tests').update({ title, test_date: testDate, subject, chapter: chapter || null, max_marks: maxMarks, updated_at: nowIso() }).eq('id', testId).select('*').single();
  if (upErr) throw new HttpError(500, upErr.message);
  let res: any;
  if (oldResult) {
    const { data, error: rErr } = await client.from('test_results').update({ ...result, updated_at: nowIso() }).eq('test_id', testId).select('*').single();
    if (rErr) throw new HttpError(500, rErr.message);
    res = data;
  } else {
    const { data, error: rErr } = await client.from('test_results').insert({ ...result, test_id: testId, student_id: test.student_id }).select('*').single();
    if (rErr) throw new HttpError(500, rErr.message);
    res = data;
  }
  await audit('TUTOR', auth.linkedId, 'TEST_UPDATED', 'tests', testId);
  return mapTestWithResult(updated, res);
}

export async function deleteTutorTest(auth: PortalAuth, testId: string) {
  const client = db();
  const { data: test } = await client.from('tests').select('*').eq('id', testId).maybeSingle();
  if (!test || test.tutor_id !== auth.linkedId) throw new HttpError(404, 'Test not found.');
  if (test.published) throw new HttpError(409, 'Published results cannot be deleted by a tutor.');
  const { error } = await client.from('tests').delete().eq('id', testId);
  if (error) throw new HttpError(500, error.message);
  await audit('TUTOR', auth.linkedId, 'TEST_DELETED', 'tests', testId);
  return { ok: true };
}

export async function listTutorTests(tutorId: string) {
  const client = db();
  const tRes = await client.from('tests').select('*').eq('tutor_id', tutorId).order('test_date', { ascending: false }).limit(400);
  if (tRes.error) throw new HttpError(500, tRes.error.message);
  const tests = tRes.data || [];
  const testIds = tests.map((t: any) => t.id);
  const studentIds = [...new Set(tests.map((t: any) => t.student_id))];
  const [rRes, pRes] = await Promise.all([
    testIds.length ? client.from('test_results').select('*').in('test_id', testIds) : Promise.resolve({ data: [], error: null } as any),
    studentIds.length ? client.from('student_profiles').select('id, student_name, req_code, guardian_name, guardian_mobile').in('id', studentIds) : Promise.resolve({ data: [], error: null } as any),
  ]);
  if (rRes.error) throw new HttpError(500, rRes.error.message);
  if (pRes.error) throw new HttpError(500, pRes.error.message);
  const rMap = new Map((rRes.data || []).map((r: any) => [r.test_id, r]));
  const pMap = new Map<string, any>((pRes.data || []).map((p: any) => [p.id, p]));
  return tests.map((t: any) => ({
    ...mapTestWithResult(t, rMap.get(t.id)),
    studentName: pMap.get(t.student_id)?.student_name || t.student_id,
    reqCode: pMap.get(t.student_id)?.req_code || t.student_id,
    guardianName: pMap.get(t.student_id)?.guardian_name || '',
    guardianMobile: pMap.get(t.student_id)?.guardian_mobile || '',
  }));
}

export async function listStudentTests(studentId: string) {
  const client = db();
  const [tRes, rRes] = await Promise.all([
    client.from('tests').select('*').eq('student_id', studentId).eq('published', true).order('test_date', { ascending: false }),
    client.from('test_results').select('*').eq('student_id', studentId),
  ]);
  if (tRes.error) throw new HttpError(500, tRes.error.message);
  if (rRes.error) throw new HttpError(500, rRes.error.message);
  const rMap = new Map((rRes.data || []).map((r: any) => [r.test_id, r]));
  return (tRes.data || []).map((t: any) => mapTestWithResult(t, rMap.get(t.id)));
}

export async function listAdminTests() {
  const client = db();
  const [tRes, rRes, pRes, tuRes] = await Promise.all([
    client.from('tests').select('*').order('test_date', { ascending: false }).limit(600),
    client.from('test_results').select('*'),
    client.from('student_profiles').select('id, student_name, req_code'),
    client.from('tutors').select('id, full_name'),
  ]);
  for (const r of [tRes, rRes, pRes, tuRes]) if (r.error) throw new HttpError(500, r.error.message);
  const rMap = new Map((rRes.data || []).map((r: any) => [r.test_id, r]));
  const pMap = new Map<string, any>((pRes.data || []).map((p: any) => [p.id, p]));
  const tuMap = new Map<string, any>((tuRes.data || []).map((t: any) => [t.id, t]));
  return (tRes.data || []).map((t: any) => ({
    ...mapTestWithResult(t, rMap.get(t.id)),
    studentName: pMap.get(t.student_id)?.student_name || t.student_id,
    reqCode: pMap.get(t.student_id)?.req_code || t.student_id,
    tutorName: tuMap.get(t.tutor_id)?.full_name || t.tutor_id,
  }));
}

export async function adminPublishTest(adminEmail: string, testId: string, body: any, ip?: string) {
  const client = db();
  const published = !!body?.published;
  const { data: test, error } = await client.from('tests').select('*').eq('id', testId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!test) throw new HttpError(404, 'Test not found.');
  const { data, error: upErr } = await client.from('tests').update({
    published, published_at: published ? nowIso() : null, published_by: published ? adminEmail : null, updated_at: nowIso(),
  }).eq('id', testId).select('*').single();
  if (upErr) throw new HttpError(500, upErr.message);
  if (published && !test.published) await notify('STUDENT', test.student_id, 'Test result published', `${test.subject}: ${test.title} result is now available.`);
  await audit('ADMIN', adminEmail, published ? 'TEST_RESULT_PUBLISHED' : 'TEST_RESULT_UNPUBLISHED', 'tests', testId, { published }, ip);
  return data;
}

// ======================================================
// STUDENT DASHBOARD
// ======================================================

export async function getStudentDashboard(studentId: string) {
  const client = db();
  const now = istNow();
  const { start, end } = monthRange(now.year, now.month);
  const [profile, attRes, hwRes, asgRes, testRes, reportRes, notifRes] = await Promise.all([
    getStudentProfile(studentId),
    client.from('attendance_records').select('*').eq('student_id', studentId).gte('attendance_date', start).lt('attendance_date', end).order('attendance_date', { ascending: true }),
    listStudentHomework(studentId),
    listStudentAssignments(studentId),
    listStudentTests(studentId),
    client.from('monthly_reports').select('id, month, year, status').eq('student_id', studentId).eq('status', 'APPROVED').order('year', { ascending: false }).order('month', { ascending: false }).limit(1),
    client.from('notifications').select('*').eq('user_role', 'STUDENT').eq('user_id', studentId).order('created_at', { ascending: false }).limit(10),
  ]);
  if (attRes.error) throw new HttpError(500, attRes.error.message);
  const records = attRes.data || [];
  const summary = summarizeAttendance(records);
  const todayRecord = records.find((r: any) => r.attendance_date === now.date) || null;
  const tutor = profile?.assigned_tutor_id ? await getTutorRow(profile.assigned_tutor_id) : null;
  const pendingHomework = hwRes.filter((h: any) => !h.submission || h.submission.status === 'CORRECTION_REQUIRED').length;
  const upcomingAssignments = asgRes.filter((a: any) => (!a.submission || a.submission.status === 'CORRECTION_REQUIRED') && a.due_date >= now.date).slice(0, 5);
  return {
    today: { date: now.date, time: now.time },
    profile: {
      id: profile.id, reqCode: profile.req_code || profile.id, studentName: profile.student_name, classBoard: profile.class_board || '',
      subjects: profile.subjects || [], area: profile.area || 'India', scheduledTiming: profile.scheduled_timing || '',
      guardianName: profile.guardian_name || '', guardianEmail: profile.guardian_email || '', guardianMobile: profile.guardian_mobile || '',
      assignedTutorId: profile.assigned_tutor_id || '', assignedTutorName: tutor?.full_name || 'Not assigned',
      tutorPhone: tutor?.phone || '', tutorEmail: tutor?.email || '',
    },
    attendance: {
      today: todayRecord, summary, records,
      month: now.month, year: now.year, monthName: MONTH_NAMES[now.month - 1],
    },
    pendingHomework,
    upcomingAssignments,
    latestTests: testRes.slice(0, 4),
    latestApprovedReport: reportRes.data?.[0] || null,
    notifications: notifRes.data || [],
  };
}

// ======================================================
// ADMIN PROGRESS & SALARY
// ======================================================

export async function listAdminProgress() {
  const client = db();
  const now = istNow();
  const { start, end } = monthRange(now.year, now.month);
  const [pRes, tRes, attRes, testsRes, resultsRes, repRes, hwRes, subRes] = await Promise.all([
    client.from('student_profiles').select('*').order('req_code', { ascending: true }),
    client.from('tutors').select('id, full_name'),
    client.from('attendance_records').select('*').gte('attendance_date', start).lt('attendance_date', end),
    client.from('tests').select('*').eq('published', true),
    client.from('test_results').select('*'),
    client.from('monthly_reports').select('*').order('year', { ascending: false }).order('month', { ascending: false }),
    client.from('homework').select('id, student_id, status'),
    client.from('homework_submissions').select('homework_id, status'),
  ]);
  for (const r of [pRes, tRes, attRes, testsRes, resultsRes, repRes, hwRes, subRes]) if (r.error) throw new HttpError(500, r.error.message);
  const tMap = new Map<string, any>((tRes.data || []).map((t: any) => [t.id, t]));
  const rMap = new Map((resultsRes.data || []).map((r: any) => [r.test_id, r]));
  const completedHw = new Set((subRes.data || []).filter((s: any) => s.status === 'COMPLETED').map((s: any) => s.homework_id));
  return (pRes.data || []).map((p: any) => {
    const att = (attRes.data || []).filter((r: any) => r.student_id === p.id);
    const summary = summarizeAttendance(att);
    const tests = (testsRes.data || []).filter((t: any) => t.student_id === p.id);
    const pcts = tests.map((t: any) => {
      const r: any = rMap.get(t.id);
      return r && Number(t.max_marks) > 0 ? (Number(r.marks_obtained) / Number(t.max_marks)) * 100 : null;
    }).filter((n: any) => n !== null) as number[];
    const reports = (repRes.data || []).filter((r: any) => r.student_id === p.id);
    const approved = reports.filter((r: any) => r.status === 'APPROVED');
    const pendingHw = (hwRes.data || []).filter((h: any) => h.student_id === p.id && h.status === 'PUBLISHED' && !completedHw.has(h.id)).length;
    return {
      studentId: p.id, reqCode: p.req_code || p.id, studentName: p.student_name, classBoard: p.class_board || '',
      tutorId: p.assigned_tutor_id || '', tutorName: tMap.get(p.assigned_tutor_id)?.full_name || 'Not assigned',
      attendance: summary,
      publishedTests: tests.length,
      averageTestPercentage: pcts.length > 0 ? Math.round((pcts.reduce((a, b) => a + b, 0) / pcts.length) * 100) / 100 : null,
      approvedReports: approved.length,
      latestReportStatus: reports[0]?.status || 'NOT_SUBMITTED',
      latestReportPeriod: reports[0] ? `${MONTH_NAMES[Number(reports[0].month) - 1]} ${reports[0].year}` : '',
      pendingHomework: pendingHw,
      reportReadyForReview: reports.some((r: any) => ['SUBMITTED', 'UNDER_REVIEW'].includes(r.status)),
    };
  });
}

export async function adminGetPayroll(query: any) {
  const client = db();
  const now = istNow();
  const { month, year } = query?.month && query?.year ? parsePeriod(query) : { month: now.month, year: now.year };
  const [repRes, payRes, tRes] = await Promise.all([
    client.from('monthly_reports').select('*').eq('month', month).eq('year', year).eq('status', 'APPROVED'),
    client.from('salary_payments').select('*').eq('month', month).eq('year', year),
    client.from('tutors').select('id, full_name'),
  ]);
  for (const r of [repRes, payRes, tRes]) if (r.error) throw new HttpError(500, r.error.message);
  const tMap = new Map<string, any>((tRes.data || []).map((t: any) => [t.id, t]));
  const payMap = new Map((payRes.data || []).map((p: any) => [p.tutor_id, p]));
  const agg = new Map<string, { reports: number; classes: number; fee: number }>();
  for (const r of repRes.data || []) {
    const cur = agg.get(r.tutor_id) || { reports: 0, classes: 0, fee: 0 };
    cur.reports += 1;
    cur.classes += Number(r.total_classes || 0);
    cur.fee += Number(r.total_fee || 0);
    agg.set(r.tutor_id, cur);
  }
  const rows = Array.from(agg.entries()).map(([tutorId, v]) => {
    const p: any = payMap.get(tutorId);
    return {
      tutorId, tutorName: tMap.get(tutorId)?.full_name || tutorId, reportsCount: v.reports, totalClasses: v.classes,
      totalFee: Math.round(v.fee * 100) / 100, status: p?.status || 'PENDING', paidAt: p?.paid_at || null,
      notes: p?.notes || '', paymentId: p?.id || null,
    };
  }).sort((a, b) => b.totalFee - a.totalFee);
  return { month, year, monthName: MONTH_NAMES[month - 1], rows, total: Math.round(rows.reduce((n, r) => n + r.totalFee, 0) * 100) / 100 };
}

export async function adminUpdatePayroll(adminEmail: string, body: any, ip?: string) {
  const client = db();
  const { month, year } = parsePeriod(body);
  const tutorId = normalId(body?.tutorId, 'Tutor ID');
  const tutor = await getTutorRow(tutorId);
  if (!tutor) throw new HttpError(404, 'Tutor ID was not found.');
  const status = String(body?.status || '');
  if (!['PAID', 'PENDING'].includes(status)) throw new HttpError(400, 'Payment status must be PAID or PENDING.');
  const notes = text(body?.notes, 500, 'Notes');
  const { data: reports, error } = await client.from('monthly_reports').select('total_fee').eq('tutor_id', tutorId).eq('month', month).eq('year', year).eq('status', 'APPROVED');
  if (error) throw new HttpError(500, error.message);
  const amount = Math.round((reports || []).reduce((n: number, r: any) => n + Number(r.total_fee || 0), 0) * 100) / 100;
  const row = {
    tutor_id: tutorId, month, year, amount, status, notes: notes || null,
    paid_at: status === 'PAID' ? nowIso() : null, marked_by: adminEmail, updated_at: nowIso(),
  };
  const { data, error: upErr } = await client.from('salary_payments').upsert(row, { onConflict: 'tutor_id,month,year' }).select('*').single();
  if (upErr) throw new HttpError(500, upErr.message);
  await notify('TUTOR', tutorId, status === 'PAID' ? 'Salary payment marked paid' : 'Salary payment marked pending', `${MONTH_NAMES[month - 1]} ${year}: Rs. ${amount.toFixed(2)}. ${notes || ''}`);
  await audit('ADMIN', adminEmail, 'SALARY_' + status, 'salary_payments', data.id, { tutorId, month, year, amount, notes }, ip);
  return data;
}

export async function getTutorSalary(tutorId: string, query: any) {
  const client = db();
  const now = istNow();
  const { month, year } = query?.month && query?.year ? parsePeriod(query) : { month: now.month, year: now.year };
  const data = await listTutorReportsForMonth(tutorId, { month, year });
  const { data: payment, error } = await client.from('salary_payments').select('*').eq('tutor_id', tutorId).eq('month', month).eq('year', year).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  return {
    month, year, monthName: MONTH_NAMES[month - 1],
    reports: data.reports,
    approvedClasses: data.approvedClasses,
    approvedTotal: data.approvedTotal,
    payment: payment || { status: 'PENDING', amount: 0, paidAt: null, notes: '' },
  };
}
