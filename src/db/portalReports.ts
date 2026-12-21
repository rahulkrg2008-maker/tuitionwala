// Monthly attendance & assessment reports: auto-fill from daily attendance,
// mandatory two-page private photo uploads, admin review workflow and audit history.
import crypto from 'crypto';
import {
  db, HttpError, nowIso, istNow, parsePeriod, monthRange, text, normalId, optionalDate,
  getStudentProfile, getTutorRow, assertTutorAssigned, notify, audit, MONTH_NAMES, type PortalAuth,
} from './portalCore.ts';

const EDITABLE_STATUSES = ['CORRECTION_REQUIRED', 'REJECTED', 'NOT_SUBMITTED'];

export function monthName(month: number): string {
  return MONTH_NAMES[month - 1] || '';
}

function defaultClarifications() {
  return {
    syllabusCoverage: '',
    homeworkPractice: '',
    strengthsWeaknesses: '',
    actionPlan: '',
  };
}

function defaultPage2(month: number, year: number, tutorName: string, classBoard: string) {
  return {
    monthTerm: `${monthName(month)} ${year}`,
    tutorName,
    classBoard,
    tutorSignature: '',
    parentSignature: '',
    overallGrade: '',
    totalTests: 0,
    totalMaxMarks: 0,
    totalMarks: 0,
    overallPercentage: 0,
    clarifications: defaultClarifications(),
  };
}

function mapAttendanceRow(r: any) {
  return {
    sNo: r.s_no,
    date: r.attendance_date || '',
    timeIn: r.time_in || '',
    timeOut: r.time_out || '',
    topic: r.topic_covered || '',
    tutorSign: r.tutor_sign || '',
    attendanceRecordId: r.attendance_record_id || null,
  };
}

function mapAssessmentRow(r: any) {
  return {
    sNo: r.s_no,
    date: r.test_date || '',
    subject: r.subject || '',
    chapter: r.chapter || '',
    maxMarks: r.max_marks == null ? '' : Number(r.max_marks),
    marksScored: r.marks_scored == null ? '' : Number(r.marks_scored),
    gradeRemarks: r.grade_remarks || '',
    parentSign: r.parent_sign || '',
  };
}

/** Loads a complete report with rows, assessments, photos and history. Authorization is done by callers. */
export async function loadReportDetail(reportId: string) {
  const client = db();
  const { data: report, error } = await client.from('monthly_reports').select('*').eq('id', reportId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!report) throw new HttpError(404, 'Monthly report not found.');

  const [profile, tutor, rowsRes, assessRes, photosRes, historyRes] = await Promise.all([
    getStudentProfile(report.student_id),
    getTutorRow(report.tutor_id),
    client.from('monthly_report_attendance').select('*').eq('report_id', report.id).order('s_no', { ascending: true }),
    client.from('monthly_report_assessments').select('*').eq('report_id', report.id).order('s_no', { ascending: true }),
    client.from('monthly_report_photos').select('*, portal_files(original_name, mime_type, size_bytes, file_id:id)').eq('report_id', report.id).order('page', { ascending: true }),
    client.from('monthly_report_history').select('*').eq('report_id', report.id).order('created_at', { ascending: false }).limit(50),
  ]);
  for (const r of [rowsRes, assessRes, photosRes, historyRes]) if (r.error) throw new HttpError(500, r.error.message);

  const photos: any = { page1: null, page2: null };
  for (const p of photosRes.data || []) {
    const meta = Array.isArray((p as any).portal_files) ? (p as any).portal_files[0] : (p as any).portal_files;
    photos[p.page === 1 ? 'page1' : 'page2'] = {
      fileId: p.file_id,
      page: p.page,
      originalName: meta?.original_name || `page-${p.page}`,
      mimeType: meta?.mime_type || 'image/jpeg',
      sizeBytes: meta?.size_bytes || 0,
      url: `/api/portal/files/${p.file_id}`,
    };
  }

  const page1Data = report.page1_data || {};
  const page2Data = report.page2_data || {};
  const presentCount = Number(report.total_classes || 0);
  const feeRate = Number(report.fee_rate || 0);
  return {
    id: report.id,
    reportId: report.id,
    reportCode: report.report_code,
    tutorId: report.tutor_id,
    tutorName: tutor?.full_name || report.tutor_id,
    studentId: report.student_id,
    reqCode: profile?.req_code || report.student_id,
    studentName: profile?.student_name || report.student_id,
    guardianName: profile?.guardian_name || '',
    guardianMobile: profile?.guardian_mobile || page1Data.parentPhone || '',
    classBoard: profile?.class_board || page1Data.classBoard || '',
    subjects: Array.isArray(profile?.subjects) ? profile.subjects : (Array.isArray(page1Data.subjects) ? page1Data.subjects : []),
    area: profile?.area || '',
    scheduledTiming: page1Data.scheduledTiming || profile?.scheduled_timing || '',
    month: Number(report.month),
    year: Number(report.year),
    monthName: monthName(Number(report.month)),
    status: report.status,
    editable: EDITABLE_STATUSES.includes(report.status),
    totalClasses: presentCount,
    absencesRescheduled: Number(page1Data.absencesRescheduled || 0),
    feeRate,
    totalFee: Number(report.total_fee || 0),
    page1: {
      scheduledTiming: page1Data.scheduledTiming || profile?.scheduled_timing || '',
      parentPhone: page1Data.parentPhone || profile?.guardian_mobile || '',
      classBoard: page1Data.classBoard || profile?.class_board || '',
      subjects: Array.isArray(page1Data.subjects) ? page1Data.subjects : (profile?.subjects || []),
      guardianSignOff: page1Data.guardianSignOff || '',
      tutorSignature: page1Data.tutorSignature || '',
      absencesRescheduled: Number(page1Data.absencesRescheduled || 0),
    },
    page2: {
      ...defaultPage2(Number(report.month), Number(report.year), tutor?.full_name || report.tutor_id, profile?.class_board || ''),
      ...page2Data,
      clarifications: { ...defaultClarifications(), ...(page2Data.clarifications || {}) },
    },
    rows: (rowsRes.data || []).map(mapAttendanceRow),
    assessments: (assessRes.data || []).map(mapAssessmentRow),
    photos,
    history: (historyRes.data || []).map((h: any) => ({
      id: h.id, action: h.action, status: h.status, reason: h.reason, actorRole: h.actor_role, actorId: h.actor_id, createdAt: h.created_at,
    })),
    revision: Number(report.revision || 1),
    submittedAt: report.submitted_at || report.submission_timestamp || null,
    submissionTimestamp: report.submission_timestamp || report.submitted_at || null,
    reviewedAt: report.reviewed_at || null,
    reviewedBy: report.reviewed_by || null,
    reviewReason: report.review_reason || null,
    createdAt: report.created_at,
    updatedAt: report.updated_at,
  };
}

export async function getTutorReportContext(tutorId: string, query: any) {
  const client = db();
  const { month, year } = parsePeriod(query);
  const studentId = normalId(query?.studentId, 'Student ID / HW Tuition ID');
  const profile = await getStudentProfile(studentId);
  if (!profile) throw new HttpError(404, 'Student profile not found.');
  const tutor = await getTutorRow(tutorId);
  if (!tutor) throw new HttpError(404, 'Tutor record not found.');

  const { data: existing } = await client.from('monthly_reports')
    .select('*').eq('tutor_id', tutorId).eq('student_id', studentId).eq('month', month).eq('year', year).maybeSingle();
  if (existing) {
    if (existing.tutor_id !== tutorId) throw new HttpError(403, 'This report belongs to another tutor.');
    await assertTutorAssigned(tutorId, studentId);
  } else {
    await assertTutorAssigned(tutorId, studentId);
  }

  const { start, end } = monthRange(year, month);
  const { data: attendance, error } = await client.from('attendance_records')
    .select('*').eq('student_id', studentId).gte('attendance_date', start).lt('attendance_date', end)
    .order('attendance_date', { ascending: true });
  if (error) throw new HttpError(500, error.message);
  const records = attendance || [];
  const present = records.filter((r: any) => r.status === 'PRESENT');
  const notHeld = records.filter((r: any) => r.status === 'CLASS_NOT_HELD');
  const feeRate = Number(profile.fee_rate || 0);

  const report = existing ? await loadReportDetail(existing.id) : null;
  const autoRows = present.slice(0, 20).map((r: any, i: number) => ({
    sNo: i + 1,
    date: r.attendance_date,
    timeIn: r.check_in_time || '',
    timeOut: r.check_out_time || '',
    topic: r.topic_covered || '',
    tutorSign: '',
    attendanceRecordId: r.id,
  }));

  return {
    today: istNow(),
    month, year, monthName: monthName(month),
    tutor: { id: tutor.id, fullName: tutor.full_name || 'Tutor', phone: tutor.phone || '', email: tutor.email || '' },
    student: {
      id: profile.id, reqCode: profile.req_code || profile.id, studentName: profile.student_name,
      classBoard: profile.class_board || '', subjects: profile.subjects || [], area: profile.area || 'India',
      scheduledTiming: profile.scheduled_timing || '', parentPhone: profile.guardian_mobile || '',
      guardianName: profile.guardian_name || '', feeRate,
    },
    presentCount: present.length,
    notHeldCount: notHeld.length,
    totalClasses: present.length,
    feeRate,
    totalFee: Math.round(present.length * feeRate * 100) / 100,
    attendancePresentDates: present.map((r: any) => r.attendance_date),
    autoRows,
    rows: report?.rows?.length ? report.rows : autoRows,
    assessments: report?.assessments?.length ? report.assessments : Array.from({ length: 7 }, (_, i) => ({
      sNo: i + 1, date: '', subject: '', chapter: '', maxMarks: '', marksScored: '', gradeRemarks: '', parentSign: '',
    })),
    page1: report?.page1 || {
      scheduledTiming: profile.scheduled_timing || '',
      parentPhone: profile.guardian_mobile || '',
      classBoard: profile.class_board || '',
      subjects: profile.subjects || [],
      guardianSignOff: '',
      tutorSignature: '',
      absencesRescheduled: notHeld.length,
    },
    page2: report?.page2 || defaultPage2(month, year, tutor.full_name || 'Tutor', profile.class_board || ''),
    report,
    editable: !report || report.editable,
  };
}

export async function submitMonthlyReport(auth: PortalAuth, body: any) {
  const client = db();
  const tutorId = auth.linkedId;
  const { month, year } = parsePeriod(body);
  const studentId = normalId(body?.studentId, 'Student ID / HW Tuition ID');
  const profile = await getStudentProfile(studentId);
  if (!profile) throw new HttpError(404, 'Student profile not found.');

  const { data: existing, error: exErr } = await client.from('monthly_reports')
    .select('*').eq('tutor_id', tutorId).eq('student_id', studentId).eq('month', month).eq('year', year).maybeSingle();
  if (exErr) throw new HttpError(500, exErr.message);
  if (existing) {
    if (existing.tutor_id !== tutorId) throw new HttpError(403, 'This report belongs to another tutor.');
    if (!['CORRECTION_REQUIRED', 'REJECTED'].includes(existing.status)) {
      throw new HttpError(409, `This report is already ${existing.status}. It can be resubmitted only after the admin requests a correction or reopens it.`);
    }
    await assertTutorAssigned(tutorId, studentId);
  } else {
    await assertTutorAssigned(tutorId, studentId);
  }

  const feeRate = Number(profile.fee_rate || 0);
  if (!(feeRate > 0)) throw new HttpError(400, 'The admin must configure a valid fee rate for this student before you submit the monthly report.');

  const { start, end } = monthRange(year, month);
  const { data: attendance, error: attErr } = await client.from('attendance_records')
    .select('*').eq('student_id', studentId).gte('attendance_date', start).lt('attendance_date', end)
    .eq('status', 'PRESENT').order('attendance_date', { ascending: true });
  if (attErr) throw new HttpError(500, attErr.message);
  const present = attendance || [];
  if (present.length === 0) throw new HttpError(400, 'No completed classes were found for this student in the selected month. Mark daily attendance first.');

  const eligible = present.slice(0, 20);
  const eligibleDates = new Set(eligible.map((r: any) => r.attendance_date));
  const inputRows = Array.isArray(body?.rows) ? body.rows : [];
  if (inputRows.length === 0) throw new HttpError(400, 'Attendance rows are missing. Reload the report to auto-fill daily attendance.');
  if (inputRows.length > 20) throw new HttpError(400, 'The attendance sheet supports a maximum of 20 rows.');
  const byDate = new Map<string, any>();
  for (const r of inputRows) {
    const date = optionalDate(r?.date, 'Attendance date');
    if (!date || !eligibleDates.has(date)) throw new HttpError(400, 'Attendance rows must match the actual PRESENT attendance dates from the database.');
    if (byDate.has(date)) throw new HttpError(400, 'Duplicate attendance date in report rows.');
    byDate.set(date, r);
  }
  if (byDate.size !== eligible.length) throw new HttpError(400, 'Every completed class date for this month must be included in the attendance sheet.');

  const rows = eligible.map((rec: any, i: number) => {
    const r = byDate.get(rec.attendance_date);
    return {
      s_no: i + 1,
      attendance_record_id: rec.id,
      attendance_date: rec.attendance_date,
      time_in: text(r?.timeIn, 20, 'Time In') || null,
      time_out: text(r?.timeOut, 20, 'Time Out') || null,
      topic_covered: text(r?.topic, 500, 'Topic covered / remarks') || null,
      tutor_sign: text(r?.tutorSign, 80, 'Tutor sign') || null,
    };
  });

  // Page 2 assessment rows (maximum 7; blank rows are ignored, grades are never invented).
  const rawAssessments = Array.isArray(body?.assessments) ? body.assessments.slice(0, 7) : [];
  const assessments: any[] = [];
  let totalMax = 0;
  let totalMarks = 0;
  for (const r of rawAssessments) {
    const hasAny = ['date', 'subject', 'chapter', 'maxMarks', 'marksScored', 'gradeRemarks', 'parentSign'].some((k) => r?.[k] !== undefined && r?.[k] !== null && String(r[k]).trim() !== '');
    if (!hasAny) continue;
    const date = optionalDate(r?.date, 'Test date');
    const subject = text(r?.subject, 80, 'Test subject', true);
    const chapter = text(r?.chapter, 200, 'Chapter / test topic');
    const max = Number(r?.maxMarks);
    const marks = Number(r?.marksScored);
    if (!Number.isFinite(max) || max <= 0) throw new HttpError(400, `Test ${assessments.length + 1}: maximum marks must be greater than 0.`);
    if (!Number.isFinite(marks) || marks < 0) throw new HttpError(400, `Test ${assessments.length + 1}: marks scored must be 0 or more.`);
    if (marks > max) throw new HttpError(400, `Test ${assessments.length + 1}: marks scored cannot be greater than maximum marks.`);
    totalMax += max;
    totalMarks += marks;
    assessments.push({
      s_no: assessments.length + 1,
      test_date: date,
      subject,
      chapter: chapter || null,
      max_marks: max,
      marks_scored: marks,
      grade_remarks: text(r?.gradeRemarks, 200, 'Grade / remarks') || null,
      parent_sign: text(r?.parentSign, 80, 'Parent sign') || null,
    });
  }
  const percentage = totalMax > 0 ? Math.round((totalMarks / totalMax) * 10000) / 100 : 0;

  const cl = body?.page2?.clarifications || {};
  const clarifications = {
    syllabusCoverage: text(cl.syllabusCoverage, 2000, 'Syllabus coverage & conceptual clarity'),
    homeworkPractice: text(cl.homeworkPractice, 2000, 'Homework, practice & class focus'),
    strengthsWeaknesses: text(cl.strengthsWeaknesses, 2000, 'Key strengths & weak areas'),
    actionPlan: text(cl.actionPlan, 2000, 'Action plan & parent feedback'),
  };
  const page1Data = {
    scheduledTiming: text(body?.page1?.scheduledTiming, 120, 'Scheduled timing') || profile.scheduled_timing || '',
    parentPhone: profile.guardian_mobile || '',
    classBoard: profile.class_board || '',
    subjects: Array.isArray(profile.subjects) ? profile.subjects : [],
    guardianSignOff: text(body?.page1?.guardianSignOff, 100, 'Guardian sign-off'),
    tutorSignature: text(body?.page1?.tutorSignature, 100, 'Tutor signature') || text(body?.page2?.tutorSignature, 100, 'Tutor signature'),
    absencesRescheduled: Number(body?.page1?.absencesRescheduled) || 0,
  };
  const page2Data = {
    monthTerm: `${monthName(month)} ${year}`,
    tutorName: text(body?.page2?.tutorName, 120, 'Tutor name') || (await getTutorRow(tutorId))?.full_name || tutorId,
    classBoard: profile.class_board || '',
    tutorSignature: text(body?.page2?.tutorSignature, 100, 'Tutor signature'),
    parentSignature: text(body?.page2?.parentSignature, 100, 'Parent / guardian sign'),
    overallGrade: text(body?.page2?.overallGrade, 120, 'Overall grade / remarks'),
    totalTests: assessments.length,
    totalMaxMarks: Math.round(totalMax * 100) / 100,
    totalMarks: Math.round(totalMarks * 100) / 100,
    overallPercentage: percentage,
    clarifications,
  };

  // Both page photographs are mandatory and must be private files uploaded by this tutor.
  const photoIds = body?.photoIds || {};
  const page1Id = text(photoIds.page1, 60, 'Page 1 photograph');
  const page2Id = text(photoIds.page2, 60, 'Page 2 photograph');
  if (!page1Id || !page2Id) throw new HttpError(400, 'Both page photographs are mandatory: Page 1 Attendance Sheet and Page 2 Test & Assessment Record.');
  const { data: files, error: fErr } = await client.from('portal_files').select('*').in('id', [page1Id, page2Id]);
  if (fErr) throw new HttpError(500, fErr.message);
  const fileMap = new Map((files || []).map((f: any) => [f.id, f]));
  for (const [page, fileId, purpose] of [[1, page1Id, 'report_page_1'], [2, page2Id, 'report_page_2']] as const) {
    const f: any = fileMap.get(fileId);
    if (!f) throw new HttpError(400, `Page ${page} photograph was not found. Please upload it again.`);
    if (f.owner_role !== 'TUTOR' || f.owner_id !== tutorId || f.purpose !== purpose) throw new HttpError(403, `Page ${page} photograph does not belong to you or has the wrong upload type.`);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.mime_type)) throw new HttpError(400, `Page ${page} photograph must be JPG, PNG or WEBP.`);
  }
  if (page1Id === page2Id) throw new HttpError(400, 'Page 1 and Page 2 must be two different photographs.');
  const { data: usedPhotos, error: usedErr } = await client.from('monthly_report_photos').select('file_id, report_id').in('file_id', [page1Id, page2Id]);
  if (usedErr) throw new HttpError(500, usedErr.message);
  for (const used of usedPhotos || []) {
    if (!existing || used.report_id !== existing.id) throw new HttpError(409, 'One of these photographs is already attached to another monthly report. Upload a new photograph.');
  }

  const totalClasses = present.length;
  const totalFee = Math.round(totalClasses * feeRate * 100) / 100;
  const now = nowIso();
  let reportId: string;
  if (existing) {
    reportId = existing.id;
    const { error: upErr } = await client.from('monthly_reports').update({
      status: 'SUBMITTED',
      page1_data: page1Data,
      page2_data: page2Data,
      total_classes: totalClasses,
      fee_rate: feeRate,
      total_fee: totalFee,
      submitted_at: now,
      submission_timestamp: now,
      reviewed_at: null,
      reviewed_by: null,
      review_reason: null,
      revision: Number(existing.revision || 1) + 1,
      updated_at: now,
    }).eq('id', reportId);
    if (upErr) throw new HttpError(500, upErr.message);
    for (const table of ['monthly_report_attendance', 'monthly_report_assessments', 'monthly_report_photos']) {
      const { error: delErr } = await client.from(table).delete().eq('report_id', reportId);
      if (delErr) throw new HttpError(500, delErr.message);
    }
  } else {
    reportId = crypto.randomUUID();
    const reportCode = `MR-${year}${String(month).padStart(2, '0')}-${studentId}-${tutorId}`;
    const { error: insErr } = await client.from('monthly_reports').insert({
      id: reportId,
      report_code: reportCode,
      tutor_id: tutorId,
      student_id: studentId,
      month, year,
      status: 'SUBMITTED',
      page1_data: page1Data,
      page2_data: page2Data,
      total_classes: totalClasses,
      fee_rate: feeRate,
      total_fee: totalFee,
      submitted_at: now,
      submission_timestamp: now,
      revision: 1,
      created_at: now,
      updated_at: now,
    });
    if (insErr) {
      if (insErr.code === '23505') throw new HttpError(409, 'A monthly report already exists for this student and month.');
      throw new HttpError(500, insErr.message);
    }
  }

  const { error: rowErr } = await client.from('monthly_report_attendance').insert(rows.map((r: any) => ({ ...r, report_id: reportId })));
  if (rowErr) throw new HttpError(500, rowErr.message);
  if (assessments.length > 0) {
    const { error: aErr } = await client.from('monthly_report_assessments').insert(assessments.map((a: any) => ({ ...a, report_id: reportId })));
    if (aErr) throw new HttpError(500, aErr.message);
  }
  const { error: phErr } = await client.from('monthly_report_photos').insert([
    { report_id: reportId, page: 1, file_id: page1Id },
    { report_id: reportId, page: 2, file_id: page2Id },
  ]);
  if (phErr) throw new HttpError(500, phErr.message);

  await client.from('monthly_report_history').insert({
    report_id: reportId,
    action: existing ? 'RESUBMITTED' : 'SUBMITTED',
    status: 'SUBMITTED',
    reason: existing?.review_reason || null,
    actor_role: 'TUTOR',
    actor_id: tutorId,
    snapshot: {
      revision: existing ? Number(existing.revision || 1) + 1 : 1,
      totalClasses, feeRate, totalFee, totalTests: assessments.length, totalMax, totalMarks, percentage,
      rows: rows.map((r: any) => ({ date: r.attendance_date, timeIn: r.time_in, timeOut: r.time_out, topic: r.topic_covered })),
      clarifications,
    },
  });
  await notify('ADMIN', 'admin', existing ? 'Monthly report resubmitted' : 'Monthly report submitted', `${profile.student_name} (${studentId}) - ${monthName(month)} ${year} by ${tutorId}.`, `/admin?tab=reports`);
  await audit('TUTOR', tutorId, existing ? 'MONTHLY_REPORT_RESUBMITTED' : 'MONTHLY_REPORT_SUBMITTED', 'monthly_reports', reportId, { studentId, month, year, totalClasses, totalFee });
  return loadReportDetail(reportId);
}

export async function listAdminReports(query: any) {
  const client = db();
  let q = client.from('monthly_reports').select('*').order('updated_at', { ascending: false }).limit(1000);
  if (query?.tutorId) q = q.eq('tutor_id', normalId(query.tutorId, 'Tutor ID'));
  if (query?.studentId) q = q.eq('student_id', normalId(query.studentId, 'Student ID'));
  if (query?.month) q = q.eq('month', Number(query.month));
  if (query?.year) q = q.eq('year', Number(query.year));
  if (query?.status) q = q.eq('status', String(query.status));
  const { data, error } = await q;
  if (error) throw new HttpError(500, error.message);
  const rows = data || [];
  const studentIds = Array.from(new Set(rows.map((r: any) => r.student_id)));
  const tutorIds = Array.from(new Set(rows.map((r: any) => r.tutor_id)));
  const [pRes, tRes, phRes] = await Promise.all([
    studentIds.length ? client.from('student_profiles').select('id, student_name, req_code').in('id', studentIds) : Promise.resolve({ data: [] } as any),
    tutorIds.length ? client.from('tutors').select('id, full_name').in('id', tutorIds) : Promise.resolve({ data: [] } as any),
    rows.length ? client.from('monthly_report_photos').select('report_id, page, file_id').in('report_id', rows.map((r: any) => r.id)) : Promise.resolve({ data: [] } as any),
  ]);
  const pMap = new Map((pRes.data || []).map((p: any) => [p.id, p]));
  const tMap = new Map((tRes.data || []).map((t: any) => [t.id, t]));
  const photoMap = new Map<string, any>();
  for (const p of phRes.data || []) {
    const cur = photoMap.get(p.report_id) || {};
    cur[p.page === 1 ? 'page1' : 'page2'] = p.file_id;
    photoMap.set(p.report_id, cur);
  }
  const tutorNameFilter = String(query?.tutorName || '').trim().toLowerCase();
  const studentNameFilter = String(query?.studentName || '').trim().toLowerCase();
  return rows.map((r: any) => {
    const t: any = tMap.get(r.tutor_id);
    const p: any = pMap.get(r.student_id);
    return {
      id: r.id, reportCode: r.report_code, tutorId: r.tutor_id, tutorName: t?.full_name || r.tutor_id,
      studentId: r.student_id, reqCode: p?.req_code || r.student_id, studentName: p?.student_name || r.student_id,
      month: Number(r.month), year: Number(r.year), monthName: monthName(Number(r.month)),
      status: r.status, totalClasses: Number(r.total_classes || 0), feeRate: Number(r.fee_rate || 0), totalFee: Number(r.total_fee || 0),
      revision: Number(r.revision || 1), submittedAt: r.submitted_at || r.submission_timestamp || null,
      reviewedAt: r.reviewed_at || null, reviewReason: r.review_reason || null, updatedAt: r.updated_at,
      photos: photoMap.get(r.id) || {},
    };
  }).filter((r: any) => (!tutorNameFilter || r.tutorName.toLowerCase().includes(tutorNameFilter) || r.tutorId.toLowerCase().includes(tutorNameFilter))
    && (!studentNameFilter || r.studentName.toLowerCase().includes(studentNameFilter) || r.studentId.toLowerCase().includes(studentNameFilter)));
}

export async function adminUpdateReportStatus(adminEmail: string, reportId: string, body: any, ip?: string) {
  const client = db();
  const target = String(body?.status || '');
  if (!['UNDER_REVIEW', 'APPROVED', 'CORRECTION_REQUIRED', 'REJECTED'].includes(target)) throw new HttpError(400, 'Invalid report status.');
  const reason = text(body?.reason, 1000, 'Reason');
  if (['CORRECTION_REQUIRED', 'REJECTED'].includes(target) && reason.length < 3) throw new HttpError(400, 'A reason is required to request correction or reject a report.');
  const { data: report, error } = await client.from('monthly_reports').select('*').eq('id', reportId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!report) throw new HttpError(404, 'Monthly report not found.');
  if (target === 'APPROVED' && !['SUBMITTED', 'UNDER_REVIEW'].includes(report.status)) throw new HttpError(409, 'Only a submitted or under-review report can be approved.');
  if (target === 'UNDER_REVIEW' && !['SUBMITTED', 'UNDER_REVIEW'].includes(report.status)) throw new HttpError(409, 'Only a submitted report can be moved under review.');
  if (report.status === 'NOT_SUBMITTED') throw new HttpError(409, 'This report has not been submitted.');

  const now = nowIso();
  const patch: any = { status: target, updated_at: now, reviewed_at: now, reviewed_by: adminEmail };
  if (['CORRECTION_REQUIRED', 'REJECTED'].includes(target)) patch.review_reason = reason;
  if (target === 'APPROVED') patch.review_reason = reason || null;
  const { error: upErr } = await client.from('monthly_reports').update(patch).eq('id', reportId);
  if (upErr) throw new HttpError(500, upErr.message);

  await client.from('monthly_report_history').insert({
    report_id: reportId, action: 'ADMIN_' + target, status: target, reason: reason || null, actor_role: 'ADMIN', actor_id: adminEmail,
    snapshot: { previousStatus: report.status, revision: report.revision, totalClasses: report.total_classes, totalFee: report.total_fee },
  });
  await audit('ADMIN', adminEmail, 'MONTHLY_REPORT_' + target, 'monthly_reports', reportId, { previousStatus: report.status, target, reason }, ip);

  const detail = await loadReportDetail(reportId);
  if (target === 'APPROVED') {
    await notify('TUTOR', report.tutor_id, 'Monthly report approved', `${detail.studentName} - ${detail.monthName} ${detail.year} is approved and final.`);
    await notify('STUDENT', report.student_id, 'Monthly progress report published', `Your approved report for ${detail.monthName} ${detail.year} is now available in the Student Portal.`);
  } else if (target === 'CORRECTION_REQUIRED') {
    await notify('TUTOR', report.tutor_id, 'Monthly report correction requested', `${detail.studentName} - ${detail.monthName} ${detail.year}: ${reason}`);
  } else if (target === 'REJECTED') {
    await notify('TUTOR', report.tutor_id, 'Monthly report rejected', `${detail.studentName} - ${detail.monthName} ${detail.year}: ${reason}`);
  } else {
    await notify('TUTOR', report.tutor_id, 'Monthly report under review', `${detail.studentName} - ${detail.monthName} ${detail.year} is being reviewed by the admin.`);
  }
  return detail;
}

export async function listStudentReports(studentId: string) {
  const client = db();
  const { data, error } = await client.from('monthly_reports')
    .select('id, report_code, month, year, total_classes, total_fee, fee_rate, status, submitted_at, reviewed_at, updated_at')
    .eq('student_id', studentId).eq('status', 'APPROVED').order('year', { ascending: false }).order('month', { ascending: false });
  if (error) throw new HttpError(500, error.message);
  return (data || []).map((r: any) => ({
    id: r.id, reportCode: r.report_code, month: Number(r.month), year: Number(r.year), monthName: monthName(Number(r.month)),
    totalClasses: Number(r.total_classes || 0), totalFee: Number(r.total_fee || 0), status: r.status,
    submittedAt: r.submitted_at, reviewedAt: r.reviewed_at,
  }));
}

export async function listTutorReportsForMonth(tutorId: string, query: any) {
  const client = db();
  const now = istNow();
  const month = query?.month ? parsePeriod({ month: query.month, year: query.year || now.year }).month : now.month;
  const year = query?.year ? Number(query.year) : now.year;
  const { data, error } = await client.from('monthly_reports').select('*').eq('tutor_id', tutorId).eq('month', month).eq('year', year).order('updated_at', { ascending: false });
  if (error) throw new HttpError(500, error.message);
  const reports = data || [];
  return {
    month, year,
    reports: reports.map((r: any) => ({
      id: r.id, reportCode: r.report_code, studentId: r.student_id, month: Number(r.month), year: Number(r.year),
      status: r.status, totalClasses: Number(r.total_classes || 0), feeRate: Number(r.fee_rate || 0), totalFee: Number(r.total_fee || 0),
      submittedAt: r.submitted_at, reviewedAt: r.reviewed_at, reviewReason: r.review_reason || null, updatedAt: r.updated_at,
    })),
    approvedTotal: Math.round(reports.filter((r: any) => r.status === 'APPROVED').reduce((n: number, r: any) => n + Number(r.total_fee || 0), 0) * 100) / 100,
    approvedClasses: reports.filter((r: any) => r.status === 'APPROVED').reduce((n: number, r: any) => n + Number(r.total_classes || 0), 0),
  };
}
