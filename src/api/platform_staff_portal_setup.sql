-- =====================================================================
-- PLATFORM EXPANSION 3/5: Staff portal academic tables
-- Copy and paste this ENTIRE script into the Supabase SQL Editor and RUN.
-- Backs assignments/assessments, notes, lesson plans, scheme of work,
-- announcements, class participation and subject reviews.
-- All file_url values point at the existing 'cbt' storage bucket under
-- the academics/ folder (Storage -> cbt -> academics).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0) Shared trigger function (re-declared here so this file can run
--    independently of the enquiries setup file)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION spring_touch_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- 1) spring_assignments — homework / assessments / projects per class+subject
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS spring_assignments CASCADE;
CREATE TABLE spring_assignments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  class TEXT NOT NULL,
  subject TEXT NOT NULL,
  title TEXT NOT NULL,
  instructions TEXT,
  due_date DATE,
  attachment_url TEXT,
  assignment_type TEXT DEFAULT 'assignment',   -- 'assignment' | 'assessment' | 'project'
  academic_session TEXT,
  term TEXT,
  created_by TEXT,                             -- staff email
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_spring_assignments_class ON spring_assignments(class);
CREATE INDEX idx_spring_assignments_subject ON spring_assignments(subject);
CREATE INDEX idx_spring_assignments_due ON spring_assignments(due_date);

-- ---------------------------------------------------------------------
-- 2) spring_notes — lesson notes / documents shared with a class+subject
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS spring_notes CASCADE;
CREATE TABLE spring_notes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  class TEXT NOT NULL,
  subject TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT,
  file_url TEXT,
  academic_session TEXT,
  term TEXT,
  uploaded_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_spring_notes_class ON spring_notes(class);
CREATE INDEX idx_spring_notes_subject ON spring_notes(subject);

-- ---------------------------------------------------------------------
-- 3) spring_lesson_plans — weekly lesson plans/outline; admin review trail
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS spring_lesson_plans CASCADE;
CREATE TABLE spring_lesson_plans (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  class TEXT NOT NULL,
  subject TEXT NOT NULL,
  academic_session TEXT,
  term TEXT,
  week INT,
  objectives TEXT,
  content TEXT,
  activities TEXT,
  resources TEXT,
  submitted_by TEXT,
  review_status TEXT DEFAULT 'pending',        -- 'pending' | 'reviewed' | 'approved' | 'revision'
  reviewed_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_spring_lesson_plans_class ON spring_lesson_plans(class);
CREATE INDEX idx_spring_lesson_plans_review ON spring_lesson_plans(review_status);

DROP TRIGGER IF EXISTS trg_spring_lesson_plans_updated ON spring_lesson_plans;
CREATE TRIGGER trg_spring_lesson_plans_updated
  BEFORE UPDATE ON spring_lesson_plans
  FOR EACH ROW EXECUTE FUNCTION spring_touch_updated_at();

-- ---------------------------------------------------------------------
-- 4) spring_scheme_of_work — termly scheme of work per class+subject
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS spring_scheme_of_work CASCADE;
CREATE TABLE spring_scheme_of_work (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  class TEXT NOT NULL,
  subject TEXT NOT NULL,
  academic_session TEXT,
  term TEXT,
  topic TEXT,
  content TEXT,
  file_url TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_spring_sow_class ON spring_scheme_of_work(class);
CREATE INDEX idx_spring_sow_subject ON spring_scheme_of_work(subject);

-- ---------------------------------------------------------------------
-- 5) spring_announcements — audience targeting:
--    'all_students' | 'all_staff' | 'public' (website news) | 'class:<name>'
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS spring_announcements CASCADE;
CREATE TABLE spring_announcements (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  audience TEXT NOT NULL DEFAULT 'all_students',
  pinned BOOLEAN DEFAULT FALSE,
  created_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_spring_announcements_audience ON spring_announcements(audience);
CREATE INDEX idx_spring_announcements_created ON spring_announcements(created_at DESC);

-- ---------------------------------------------------------------------
-- 6) spring_class_participation — per-lesson participation scores.
--    one record per student/subject/day keeps re-scans idempotent.
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS spring_class_participation CASCADE;
CREATE TABLE spring_class_participation (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id BIGINT,
  student_name TEXT NOT NULL,
  class TEXT NOT NULL,
  subject TEXT NOT NULL,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  score INT CHECK (score >= 0 AND score <= 5),
  note TEXT,
  recorded_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT uq_participation_student_subject_day UNIQUE (student_name, class, subject, date)
);
CREATE INDEX idx_spring_participation_class ON spring_class_participation(class);
CREATE INDEX idx_spring_participation_student ON spring_class_participation(student_name);

-- ---------------------------------------------------------------------
-- 7) spring_student_reviews — teacher written review per subject/term
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS spring_student_reviews CASCADE;
CREATE TABLE spring_student_reviews (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id BIGINT,
  student_name TEXT NOT NULL,
  class TEXT NOT NULL,
  subject TEXT NOT NULL,
  academic_session TEXT,
  term TEXT,
  review TEXT,
  rating INT CHECK (rating >= 0 AND rating <= 10),
  recorded_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT uq_review_student_subject_term UNIQUE (student_name, class, subject, term, academic_session)
);
CREATE INDEX idx_spring_reviews_student ON spring_student_reviews(student_name);
CREATE INDEX idx_spring_reviews_class ON spring_student_reviews(class);

-- ---------------------------------------------------------------------
-- 8) Verify
-- ---------------------------------------------------------------------
SELECT tablename FROM pg_tables
WHERE tablename IN ('spring_assignments','spring_notes','spring_lesson_plans',
  'spring_scheme_of_work','spring_announcements','spring_class_participation','spring_student_reviews')
ORDER BY tablename;
