-- =========================================================
-- TUITION WALLAH - PORTAL, ATTENDANCE & ACADEMICS MIGRATION
-- =========================================================
-- Safe to run after supabase_schema.sql and supabase_hardening.sql.
-- This migration is additive: it does not drop or rewrite existing records.
-- Run this whole file once in Supabase Dashboard > SQL Editor.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------
-- 1. STUDENT PROFILES (linked to existing tuition_requirements)
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_profiles (
  id TEXT PRIMARY KEY REFERENCES public.tuition_requirements(id) ON DELETE RESTRICT,
  req_code TEXT NOT NULL,
  student_name TEXT NOT NULL,
  guardian_name TEXT,
  guardian_email TEXT NOT NULL,
  guardian_mobile TEXT NOT NULL,
  class_board TEXT,
  subjects JSONB NOT NULL DEFAULT '[]'::jsonb,
  area TEXT,
  assigned_tutor_id TEXT REFERENCES public.tutors(id) ON DELETE SET NULL,
  scheduled_timing TEXT,
  fee_rate NUMERIC(10,2),
  enrolled BOOLEAN NOT NULL DEFAULT FALSE,
  classes_started BOOLEAN NOT NULL DEFAULT FALSE,
  portal_registration_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','SUSPENDED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_profiles_tutor ON public.student_profiles(assigned_tutor_id);
CREATE INDEX IF NOT EXISTS idx_student_profiles_status ON public.student_profiles(status);

-- ---------------------------------------------------------
-- 2. PORTAL ACCOUNTS (server-side password hashes only)
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.portal_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role TEXT NOT NULL CHECK (role IN ('TUTOR','STUDENT')),
  linked_id TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING_ADMIN_APPROVAL'
    CHECK (status IN ('PENDING_ADMIN_APPROVAL','APPROVED','REJECTED','SUSPENDED')),
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT portal_accounts_role_linked_unique UNIQUE (role, linked_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS portal_accounts_role_email_unique
  ON public.portal_accounts(role, lower(email));
CREATE INDEX IF NOT EXISTS idx_portal_accounts_status ON public.portal_accounts(status);
CREATE INDEX IF NOT EXISTS idx_portal_accounts_linked ON public.portal_accounts(linked_id);

-- ---------------------------------------------------------
-- 3. FILE METADATA (private storage authorization)
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.portal_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket TEXT NOT NULL,
  storage_path TEXT NOT NULL UNIQUE,
  owner_role TEXT NOT NULL CHECK (owner_role IN ('TUTOR','STUDENT','ADMIN')),
  owner_id TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN (
    'report_page_1','report_page_2','homework_attachment','homework_submission',
    'assignment_attachment','assignment_submission','tutor_identity'
  )),
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_portal_files_owner ON public.portal_files(owner_role, owner_id);

-- ---------------------------------------------------------
-- 4. TUTOR <-> STUDENT ASSIGNMENTS (one active tutor per student)
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tutor_student_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id TEXT NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS tutor_student_one_active_per_student
  ON public.tutor_student_assignments(student_id) WHERE active = TRUE;
CREATE UNIQUE INDEX IF NOT EXISTS tutor_student_unique_active_pair
  ON public.tutor_student_assignments(tutor_id, student_id) WHERE active = TRUE;
CREATE INDEX IF NOT EXISTS idx_assignments_tutor ON public.tutor_student_assignments(tutor_id, active);

-- ---------------------------------------------------------
-- 5. DAILY ATTENDANCE (server timestamps; one record per student/date)
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id TEXT NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  tutor_id TEXT NOT NULL REFERENCES public.tutors(id) ON DELETE RESTRICT,
  attendance_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PRESENT','CLASS_NOT_HELD')),
  check_in_time TEXT,
  check_out_time TEXT,
  topic_covered TEXT,
  reason TEXT,
  marked_by_role TEXT NOT NULL DEFAULT 'TUTOR',
  marked_by_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT attendance_one_per_student_date UNIQUE (student_id, attendance_date)
);

CREATE INDEX IF NOT EXISTS idx_attendance_tutor_date ON public.attendance_records(tutor_id, attendance_date DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON public.attendance_records(student_id, attendance_date DESC);

-- ---------------------------------------------------------
-- 6. MONTHLY REPORTS
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.monthly_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_code TEXT NOT NULL UNIQUE,
  tutor_id TEXT NOT NULL REFERENCES public.tutors(id) ON DELETE RESTRICT,
  student_id TEXT NOT NULL REFERENCES public.student_profiles(id) ON DELETE RESTRICT,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  year INTEGER NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  status TEXT NOT NULL DEFAULT 'NOT_SUBMITTED' CHECK (status IN (
    'NOT_SUBMITTED','SUBMITTED','UNDER_REVIEW','APPROVED','CORRECTION_REQUIRED','REJECTED'
  )),
  page1_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  page2_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  total_classes INTEGER NOT NULL DEFAULT 0 CHECK (total_classes >= 0),
  fee_rate NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (fee_rate >= 0),
  total_fee NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total_fee >= 0),
  submission_timestamp TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT,
  review_reason TEXT,
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT monthly_reports_one_period UNIQUE (tutor_id, student_id, month, year)
);

CREATE INDEX IF NOT EXISTS idx_monthly_reports_period ON public.monthly_reports(year DESC, month DESC, status);
CREATE INDEX IF NOT EXISTS idx_monthly_reports_tutor ON public.monthly_reports(tutor_id);
CREATE INDEX IF NOT EXISTS idx_monthly_reports_student ON public.monthly_reports(student_id);

CREATE TABLE IF NOT EXISTS public.monthly_report_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES public.monthly_reports(id) ON DELETE CASCADE,
  s_no INTEGER NOT NULL CHECK (s_no BETWEEN 1 AND 20),
  attendance_date DATE,
  time_in TEXT,
  time_out TEXT,
  topic_covered TEXT,
  tutor_sign TEXT,
  attendance_record_id UUID REFERENCES public.attendance_records(id) ON DELETE SET NULL,
  CONSTRAINT monthly_report_attendance_unique UNIQUE (report_id, s_no)
);

CREATE TABLE IF NOT EXISTS public.monthly_report_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES public.monthly_reports(id) ON DELETE CASCADE,
  s_no INTEGER NOT NULL CHECK (s_no BETWEEN 1 AND 7),
  test_date DATE,
  subject TEXT,
  chapter TEXT,
  max_marks NUMERIC(8,2) CHECK (max_marks IS NULL OR max_marks >= 0),
  marks_scored NUMERIC(8,2) CHECK (marks_scored IS NULL OR marks_scored >= 0),
  grade_remarks TEXT,
  parent_sign TEXT,
  CONSTRAINT monthly_report_assessment_unique UNIQUE (report_id, s_no)
);

CREATE TABLE IF NOT EXISTS public.monthly_report_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES public.monthly_reports(id) ON DELETE CASCADE,
  page INTEGER NOT NULL CHECK (page IN (1,2)),
  file_id UUID NOT NULL UNIQUE REFERENCES public.portal_files(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT monthly_report_photo_unique UNIQUE (report_id, page)
);

CREATE TABLE IF NOT EXISTS public.monthly_report_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES public.monthly_reports(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  status TEXT,
  reason TEXT,
  actor_role TEXT NOT NULL,
  actor_id TEXT,
  snapshot JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_report_history_report ON public.monthly_report_history(report_id, created_at DESC);

-- ---------------------------------------------------------
-- 7. HOMEWORK
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.homework (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id TEXT NOT NULL REFERENCES public.tutors(id) ON DELETE RESTRICT,
  student_id TEXT NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  description TEXT,
  due_date DATE NOT NULL,
  attachment_file_id UUID REFERENCES public.portal_files(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('PUBLISHED','CLOSED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_homework_student ON public.homework(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_homework_tutor ON public.homework(tutor_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.homework_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  homework_id UUID NOT NULL UNIQUE REFERENCES public.homework(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  file_id UUID NOT NULL REFERENCES public.portal_files(id) ON DELETE RESTRICT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED','COMPLETED','CORRECTION_REQUIRED')),
  tutor_feedback TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

-- ---------------------------------------------------------
-- 8. ASSIGNMENTS
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id TEXT NOT NULL REFERENCES public.tutors(id) ON DELETE RESTRICT,
  student_id TEXT NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  instructions TEXT,
  due_date DATE NOT NULL,
  attachment_file_id UUID REFERENCES public.portal_files(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('PUBLISHED','CLOSED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assignments_student ON public.assignments(student_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.assignment_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL UNIQUE REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  file_id UUID NOT NULL REFERENCES public.portal_files(id) ON DELETE RESTRICT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED','COMPLETED','CORRECTION_REQUIRED')),
  tutor_feedback TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

-- ---------------------------------------------------------
-- 9. TESTS & RESULTS
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id TEXT NOT NULL REFERENCES public.tutors(id) ON DELETE RESTRICT,
  student_id TEXT NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  test_date DATE NOT NULL,
  subject TEXT NOT NULL,
  chapter TEXT,
  max_marks NUMERIC(8,2) NOT NULL CHECK (max_marks > 0),
  published BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  published_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tests_student ON public.tests(student_id, test_date DESC);
CREATE INDEX IF NOT EXISTS idx_tests_tutor ON public.tests(tutor_id, test_date DESC);

CREATE TABLE IF NOT EXISTS public.test_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id UUID NOT NULL UNIQUE REFERENCES public.tests(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  marks_obtained NUMERIC(8,2) NOT NULL CHECK (marks_obtained >= 0),
  grade_remarks TEXT,
  tutor_feedback TEXT,
  syllabus_coverage TEXT,
  conceptual_clarity TEXT,
  homework_performance TEXT,
  key_strengths TEXT,
  weak_areas TEXT,
  improvement_plan TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------
-- 10. NOTIFICATIONS, AUDIT, PASSWORD RESET REQUESTS, SALARY
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_role TEXT NOT NULL CHECK (user_role IN ('ADMIN','TUTOR','STUDENT')),
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  link TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_role, user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_role TEXT NOT NULL,
  actor_id TEXT,
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  details JSONB,
  ip TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS public.password_reset_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role TEXT NOT NULL CHECK (role IN ('TUTOR','STUDENT')),
  identifier TEXT NOT NULL,
  account_id UUID REFERENCES public.portal_accounts(id) ON DELETE SET NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','RESOLVED')),
  code TEXT,
  code_expires_at TIMESTAMPTZ,
  code_attempts INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  resolved_by TEXT
);

CREATE TABLE IF NOT EXISTS public.salary_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id TEXT NOT NULL REFERENCES public.tutors(id) ON DELETE CASCADE,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  year INTEGER NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PAID')),
  paid_at TIMESTAMPTZ,
  notes TEXT,
  marked_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT salary_payments_unique UNIQUE (tutor_id, month, year)
);

-- ---------------------------------------------------------
-- 11. PRIVATE STORAGE BUCKETS
-- ---------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('portal-monthly-reports', 'portal-monthly-reports', false, 6291456, ARRAY['image/jpeg','image/png','image/webp']),
  ('portal-homework', 'portal-homework', false, 6291456, ARRAY['image/jpeg','image/png','image/webp','application/pdf']),
  ('portal-assignments', 'portal-assignments', false, 6291456, ARRAY['image/jpeg','image/png','image/webp','application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ---------------------------------------------------------
-- 12. ROW LEVEL SECURITY + SERVICE ROLE ONLY ACCESS
-- ---------------------------------------------------------
ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tutor_student_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_report_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_report_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_report_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_report_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.password_reset_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_payments ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;

-- Portal tables are accessed ONLY by the Express backend with the service-role key.
-- No anon/authenticated policies are created, so direct browser access is denied.

SELECT 'Tuition Wallah portal migration complete' AS status;
