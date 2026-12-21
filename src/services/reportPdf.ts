// Generates the two-page monthly report PDF in the same structure as the uploaded
// "Tuition_Wallah_Attendance_Sheet-v4.pdf" sheet. Server-side only.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { LOGO_PNG_BASE64 } from './logoBase64.ts';

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M = 36;
const NAVY = rgb(0.10, 0.08, 0.02);
const BLUE = rgb(0.60, 0.42, 0.0);
const SKY = rgb(1, 0.957, 0.839);
const PALE = rgb(1, 0.98, 0.925);
const INK = rgb(0.09, 0.13, 0.19);
const GREY = rgb(0.38, 0.44, 0.52);
const BORDER = rgb(0.94, 0.86, 0.63);

function clean(value: unknown, max = 500): string {
  let s = value == null ? '' : String(value);
  s = s
    .replace(/₹/g, 'Rs.')
    .replace(/[–—]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/•/g, '-')
    .replace(/\u00a0/g, ' ')
    .replace(/[\r\n\t]+/g, ' ')
    // Standard PDF fonts only support WinAnsi characters.
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

function fit(text: string, font: PDFFont, size: number, maxWidth: number): string {
  let s = clean(text);
  if (font.widthOfTextAtSize(s, size) <= maxWidth) return s;
  while (s.length > 1 && font.widthOfTextAtSize(s + '…', size) > maxWidth) s = s.slice(0, -1);
  return s + '…';
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number, maxLines = 4): string[] {
  const words = clean(text, 1500).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) line = next;
    else {
      if (line) lines.push(line);
      line = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines.length ? lines : [''];
}

function drawWrapped(page: PDFPage, value: string, x: number, yTop: number, width: number, font: PDFFont, size: number, color = INK, maxLines = 4): void {
  const lines = wrap(value, font, size, width, maxLines);
  lines.forEach((line, i) => page.drawText(line, { x, y: yTop - i * (size + 2), size, font, color }));
}

interface Fonts { regular: PDFFont; bold: PDFFont; italic: PDFFont }

function cell(page: PDFPage, x: number, y: number, w: number, h: number, fill?: ReturnType<typeof rgb>) {
  page.drawRectangle({ x, y, width: w, height: h, borderColor: BORDER, borderWidth: 0.7, color: fill });
}

function labelValue(page: PDFPage, fonts: Fonts, x: number, y: number, w: number, h: number, label: string, value: string) {
  cell(page, x, y, w, h, PALE);
  page.drawText(clean(label), { x: x + 5, y: y + h - 9, size: 6.4, font: fonts.bold, color: GREY });
  page.drawText(fit(value || '-', fonts.regular, 8.6, w - 10), { x: x + 5, y: y + 4, size: 8.6, font: fonts.regular, color: INK });
}

async function drawHeader(doc: PDFDocument, page: PDFPage, fonts: Fonts, title: string, logo: any) {
  if (logo) {
    try { page.drawImage(logo, { x: M, y: PAGE_H - 82, width: 44, height: 44 }); } catch { /* logo is optional */ }
  }
  page.drawText('Tuition Wallah', { x: M + 52, y: PAGE_H - 47, size: 17, font: fonts.bold, color: NAVY });
  page.drawText('The Right Teacher, At Your Doorstep.', { x: M + 52, y: PAGE_H - 61, size: 8.2, font: fonts.italic, color: BLUE });
  page.drawText('Student & Tutor Management System', { x: PAGE_W - M - 120, y: PAGE_H - 47, size: 7, font: fonts.regular, color: GREY });
  page.drawLine({ start: { x: M, y: PAGE_H - 86 }, end: { x: PAGE_W - M, y: PAGE_H - 86 }, thickness: 2.2, color: BLUE });

  const pillW = 330;
  page.drawRectangle({ x: (PAGE_W - pillW) / 2, y: PAGE_H - 112, width: pillW, height: 20, color: NAVY });
  const tw = fonts.bold.widthOfTextAtSize(title, 10.5);
  page.drawText(title, { x: (PAGE_W - tw) / 2, y: PAGE_H - 106.5, size: 10.5, font: fonts.bold, color: rgb(1, 1, 1) });
}

function drawFooter(page: PDFPage, fonts: Fonts, reportCode: string, pageNo: number, total = 2) {
  page.drawLine({ start: { x: M, y: 30 }, end: { x: PAGE_W - M, y: 30 }, thickness: 0.6, color: BORDER });
  page.drawText(`Generated from Tuition Wallah portal  |  Report: ${clean(reportCode, 60)}`, { x: M, y: 20, size: 6.6, font: fonts.regular, color: GREY });
  const footer = `Page ${pageNo} of ${total}`;
  page.drawText(footer, { x: PAGE_W - M - fonts.regular.widthOfTextAtSize(footer, 6.6), y: 20, size: 6.6, font: fonts.regular, color: GREY });
}

export async function generateMonthlyReportPdf(detail: any): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Tuition Wallah - Monthly Report - ${detail.studentId} - ${detail.monthName} ${detail.year}`);
  doc.setAuthor('Tuition Wallah');
  doc.setSubject('Home Tutor Attendance Sheet and Test & Regular Assessment Record');

  const fonts: Fonts = {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    italic: await doc.embedFont(StandardFonts.HelveticaOblique),
  };
  let logo: any = null;
  try { logo = await doc.embedPng(Buffer.from(LOGO_PNG_BASE64, 'base64')); } catch { logo = null; }

  const page1 = doc.addPage([PAGE_W, PAGE_H]);
  await drawHeader(doc, page1, fonts, 'HOME TUTOR ATTENDANCE SHEET', logo);
  const contentW = PAGE_W - M * 2;
  const half = (contentW - 4) / 2;

  // Student information block (4 rows x 2 columns)
  const infoTop = PAGE_H - 122;
  const infoH = 25;
  const subjects = Array.isArray(detail.subjects) ? detail.subjects.join(', ') : (detail.subjects || '');
  const info: [string, string, string, string][] = [
    ['Tutor Name', detail.tutorName, 'Month / Year', `${detail.monthName} ${detail.year}`],
    ['Student Name', detail.studentName, 'Class / Board', detail.classBoard],
    ['Subject(s)', subjects, 'Scheduled Timing', detail.scheduledTiming],
    ['Parent Phone', detail.guardianMobile, 'Fee Rate (Rs.)', detail.feeRate ? String(Number(detail.feeRate).toFixed(2)) : '-'],
  ];
  info.forEach((row, i) => {
    const y = infoTop - (i + 1) * infoH;
    labelValue(page1, fonts, M, y, half, infoH, row[0], row[1]);
    labelValue(page1, fonts, M + half + 4, y, half, infoH, row[2], row[3]);
  });
  const metaY = infoTop - 4 * infoH - 11;
  page1.drawText(fit(`Student ID: ${detail.studentId}   |   Tutor ID: ${detail.tutorId}   |   Report ID: ${detail.reportCode}`, fonts.regular, 7.3, contentW), {
    x: M, y: metaY, size: 7.3, font: fonts.regular, color: GREY,
  });

  // Attendance table: 20 rows, matching the uploaded sheet.
  const tableTop = metaY - 12;
  const cols = [26, 62, 52, 52, 226, contentW - (26 + 62 + 52 + 52 + 226)];
  const headers = ['S.No.', 'Date', 'Time In', 'Time Out', 'Topic Covered / Remarks', 'Tutor Sign'];
  const headH = 22;
  const rowH = 21;
  let y = tableTop - headH;
  let x = M;
  headers.forEach((h, i) => {
    cell(page1, x, y, cols[i], headH, NAVY);
    const tw = fonts.bold.widthOfTextAtSize(h, 7.2);
    page1.drawText(h, { x: x + (cols[i] - tw) / 2, y: y + 7.5, size: 7.2, font: fonts.bold, color: rgb(1, 1, 1) });
    x += cols[i];
  });
  const rows = Array.isArray(detail.rows) ? detail.rows : [];
  for (let i = 0; i < 20; i++) {
    y -= rowH;
    const row = rows[i];
    const fill = i % 2 === 1 ? PALE : rgb(1, 1, 1);
    const values = row
      ? [String(i + 1), formatDate(row.date), row.timeIn || '', row.timeOut || '', row.topic || '', row.tutorSign || '']
      : [String(i + 1), '', '', '', '', ''];
    let cx = M;
    values.forEach((val, ci) => {
      cell(page1, cx, y, cols[ci], rowH, fill);
      const size = ci === 4 ? 7.2 : 7.7;
      const txt = fit(val, fonts.regular, size, cols[ci] - 7);
      page1.drawText(txt, { x: cx + 4, y: y + 7, size, font: fonts.regular, color: INK });
      cx += cols[ci];
    });
  }

  // Summary
  const boxTop = y - 13;
  const boxH = 28;
  labelValue(page1, fonts, M, boxTop - boxH, half, boxH, 'Total Classes Completed', String(detail.totalClasses));
  labelValue(page1, fonts, M + half + 4, boxTop - boxH, half, boxH, 'Absences / Rescheduled', String(detail.absencesRescheduled || 0));
  labelValue(page1, fonts, M, boxTop - boxH * 2 - 4, half, boxH, 'Total Fee Payable (Rs.)', Number(detail.totalFee || 0).toFixed(2));
  labelValue(page1, fonts, M + half + 4, boxTop - boxH * 2 - 4, half, boxH, 'Guardian Sign-off', detail.page1?.guardianSignOff || '');
  drawFooter(page1, fonts, detail.reportCode, 1);

  // ================= PAGE 2 =================
  const page2 = doc.addPage([PAGE_W, PAGE_H]);
  await drawHeader(doc, page2, fonts, 'TEST & REGULAR ASSESSMENT RECORD', logo);
  const p2InfoTop = PAGE_H - 122;
  const p2Rows: [string, string, string, string][] = [
    ['Student Name', detail.studentName, 'Class / Board', detail.classBoard],
    ['Tutor Name', detail.tutorName, 'Month / Term', `${detail.monthName} ${detail.year}`],
  ];
  p2Rows.forEach((row, i) => {
    const yy = p2InfoTop - (i + 1) * infoH;
    labelValue(page2, fonts, M, yy, half, infoH, row[0], row[1]);
    labelValue(page2, fonts, M + half + 4, yy, half, infoH, row[2], row[3]);
  });
  const p2MetaY = p2InfoTop - 2 * infoH - 11;
  page2.drawText(fit(`Student ID: ${detail.studentId}   |   Tutor ID: ${detail.tutorId}   |   Report ID: ${detail.reportCode}`, fonts.regular, 7.3, contentW), {
    x: M, y: p2MetaY, size: 7.3, font: fonts.regular, color: GREY,
  });

  const aCols = [26, 58, 70, 135, 44, 46, contentW - (26 + 58 + 70 + 135 + 44 + 46 + 50), 50];
  const aHeaders = ['S.No.', 'Date', 'Subject', 'Chapter / Test Topic', 'Max Marks', 'Marks Scored', 'Grade / Remarks', 'Parent Sign'];
  const aHeadH = 24;
  const aRowH = 25;
  let ay = p2MetaY - 13 - aHeadH;
  let ax = M;
  aHeaders.forEach((h, i) => {
    cell(page2, ax, ay, aCols[i], aHeadH, NAVY);
    const lines = h.split(' ');
    if (h.length <= 11) {
      const tw = fonts.bold.widthOfTextAtSize(h, 6.8);
      page2.drawText(h, { x: ax + Math.max(2, (aCols[i] - tw) / 2), y: ay + 8.5, size: 6.8, font: fonts.bold, color: rgb(1, 1, 1) });
    } else {
      const l1 = lines.slice(0, 2).join(' ');
      const l2 = lines.slice(2).join(' ');
      page2.drawText(l1, { x: ax + 3, y: ay + 13, size: 6.2, font: fonts.bold, color: rgb(1, 1, 1) });
      if (l2) page2.drawText(l2, { x: ax + 3, y: ay + 5, size: 6.2, font: fonts.bold, color: rgb(1, 1, 1) });
    }
    ax += aCols[i];
  });
  const assessments = Array.isArray(detail.assessments) ? detail.assessments : [];
  for (let i = 0; i < 7; i++) {
    ay -= aRowH;
    const row = assessments[i];
    const fill = i % 2 === 1 ? PALE : rgb(1, 1, 1);
    const vals = row
      ? [String(i + 1), formatDate(row.date), row.subject || '', row.chapter || '', row.maxMarks === '' || row.maxMarks == null ? '' : String(row.maxMarks), row.marksScored === '' || row.marksScored == null ? '' : String(row.marksScored), row.gradeRemarks || '', row.parentSign || '']
      : [String(i + 1), '', '', '', '', '', '', ''];
    let cx = M;
    vals.forEach((val, ci) => {
      cell(page2, cx, ay, aCols[ci], aRowH, fill);
      page2.drawText(fit(val, fonts.regular, 7.2, aCols[ci] - 6), { x: cx + 3.5, y: ay + 8.5, size: 7.2, font: fonts.regular, color: INK });
      cx += aCols[ci];
    });
  }

  // Detailed Student Progress & Performance Clarification
  let cy = ay - 18;
  page2.drawRectangle({ x: M, y: cy - 17, width: contentW, height: 19, color: SKY });
  page2.drawText('Detailed Student Progress & Performance Clarification', { x: M + 6, y: cy - 11.5, size: 8.8, font: fonts.bold, color: NAVY });
  const cl = detail.page2?.clarifications || {};
  const clarifications: [string, string][] = [
    ['Syllabus Coverage & Conceptual Clarity', cl.syllabusCoverage || ''],
    ['Homework, Practice & Class Focus', cl.homeworkPractice || ''],
    ['Key Strengths & Weak Areas to Improve', cl.strengthsWeaknesses || ''],
    ['Action Plan & Parent Feedback', cl.actionPlan || ''],
  ];
  cy -= 22;
  const cBoxH = 42;
  for (const [label, val] of clarifications) {
    cell(page2, M, cy - cBoxH, contentW, cBoxH, rgb(1, 1, 1));
    page2.drawText(clean(label), { x: M + 6, y: cy - 10, size: 6.6, font: fonts.bold, color: BLUE });
    drawWrapped(page2, val || '-', M + 6, cy - 20, contentW - 12, fonts.regular, 7.4, INK, 2);
    cy -= cBoxH + 4;
  }

  // Summary + signatures
  cy -= 4;
  const sBoxH = 27;
  const roundedPct = detail.page2?.totalMaxMarks > 0 ? `${Number(detail.page2.overallPercentage || 0).toFixed(2)}%` : '-';
  const overall = `Overall Percentage: ${roundedPct}${detail.page2?.overallGrade ? '   |   Grade / Remarks: ' + detail.page2.overallGrade : ''}`;
  labelValue(page2, fonts, M, cy - sBoxH, half, sBoxH, 'Total Tests Conducted', String(detail.page2?.totalTests || 0));
  labelValue(page2, fonts, M + half + 4, cy - sBoxH, half, sBoxH, 'Overall Percentage / Grade', overall);
  labelValue(page2, fonts, M, cy - sBoxH * 2 - 4, half, sBoxH, 'Tutor Signature', detail.page2?.tutorSignature || '');
  labelValue(page2, fonts, M + half + 4, cy - sBoxH * 2 - 4, half, sBoxH, 'Parent / Guardian Sign', detail.page2?.parentSignature || '');
  drawFooter(page2, fonts, detail.reportCode, 2);

  return doc.save();
}

function formatDate(value: unknown): string {
  const s = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const [y, m, d] = s.split('-');
  return `${d}/${m}/${y}`;
}
