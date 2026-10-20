-- =====================================================================
-- FEATURE EXPANSION SETUP: Staff, Attendance, Audit Logs, Result History
-- Copy and paste this ENTIRE script into the Supabase SQL Editor and RUN.
-- Convention: DROP before CREATE (reliable in Supabase query runner),
-- all table/column names lowercase_with_underscores.
-- NOTE: This script is additive for new tables. spring_result_history is
-- created with LIKE spring_result so it mirrors the live schema exactly.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) spring_staff — staff directory for staff attendance
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS spring_staff CASCADE;
CREATE TABLE spring_staff (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT DEFAULT 'Staff',            -- 'Staff' | 'Teacher' | 'Admin'
  email TEXT,
  phone TEXT,
  status TEXT DEFAULT 'active',         -- 'active' | 'inactive'
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_spring_staff_name ON spring_staff(name);
CREATE INDEX idx_spring_staff_status ON spring_staff(status);

-- ---------------------------------------------------------------------
-- 2) spring_attendance — daily student check-ins (QR or manual)
--    unique(student_name, class, date) blocks duplicates server-side
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS spring_attendance CASCADE;
CREATE TABLE spring_attendance (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id BIGINT,
  student_name TEXT NOT NULL,
  class TEXT NOT NULL,
  date DATE NOT NULL,
  session TEXT,
  term TEXT,
  check_in_time TIMESTAMPTZ DEFAULT NOW(),
  method TEXT DEFAULT 'manual',         -- 'qr' | 'manual'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT uq_attendance_student_day UNIQUE (student_name, class, date)
);
CREATE INDEX idx_spring_attendance_date ON spring_attendance(date);
CREATE INDEX idx_spring_attendance_class ON spring_attendance(class);
CREATE INDEX idx_spring_attendance_term ON spring_attendance(term);
CREATE INDEX idx_spring_attendance_name ON spring_attendance(student_name);

-- ---------------------------------------------------------------------
-- 3) spring_staff_attendance — daily staff check-ins
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS spring_staff_attendance CASCADE;
CREATE TABLE spring_staff_attendance (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  staff_id UUID REFERENCES spring_staff(id) ON DELETE SET NULL,
  staff_name TEXT NOT NULL,
  role TEXT,
  date DATE NOT NULL,
  session TEXT,
  term TEXT,
  check_in_time TIMESTAMPTZ DEFAULT NOW(),
  method TEXT DEFAULT 'manual',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT uq_staff_attendance_day UNIQUE (staff_name, date)
);
CREATE INDEX idx_spring_staff_att_date ON spring_staff_attendance(date);
CREATE INDEX idx_spring_staff_att_name ON spring_staff_attendance(staff_name);

-- ---------------------------------------------------------------------
-- 4) spring_auditlogs — every admin/teacher action (developer excluded
--    client-side in src/api/auditLog.js)
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS spring_auditlogs CASCADE;
CREATE TABLE spring_auditlogs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email TEXT NOT NULL,
  actor_name TEXT,                      -- human-readable snapshot of the actor (staff name)
  role TEXT,
  action TEXT NOT NULL,                 -- e.g. 'student_add', 'result_update'
  target_table TEXT,
  record_id TEXT,
  details JSONB DEFAULT '{}'::jsonb,    -- before/after snapshot
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_spring_auditlogs_created ON spring_auditlogs(created_at);
CREATE INDEX idx_spring_auditlogs_email ON spring_auditlogs(email);
CREATE INDEX idx_spring_auditlogs_action ON spring_auditlogs(action);

-- ---------------------------------------------------------------------
-- 5) spring_result_history — archive of spring_result rows per session.
--    LIKE INCLUDING ALL mirrors the live spring_result schema exactly
--    (keeps raw JSONB untouched).
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS spring_result_history CASCADE;
CREATE TABLE spring_result_history (
  LIKE spring_result INCLUDING ALL,
  archived_at TIMESTAMPTZ DEFAULT NOW(),
  archived_session TEXT
);
-- spring_result may already own a primary key via LIKE; ensure index on lookups
CREATE INDEX IF NOT EXISTS idx_spring_result_history_studentid ON spring_result_history("studentId");
CREATE INDEX IF NOT EXISTS idx_spring_result_history_class ON spring_result_history("studentClass");

-- ---------------------------------------------------------------------
-- 6) spring_settings — optional session history bookkeeping column
-- ---------------------------------------------------------------------
ALTER TABLE spring_settings ADD COLUMN IF NOT EXISTS session_history JSONB DEFAULT '[]'::jsonb;

-- ---------------------------------------------------------------------
-- 7) Passport placeholder backfill
--    IMPORTANT: manually upload a 'placeholder.png' image into the
--    Supabase Storage 'passport' bucket (Storage -> passport -> Upload),
--    then run the backfill below. Until then, students without a photo
--    keep showing as before.
-- ---------------------------------------------------------------------
-- UPDATE spring_student SET passport = 'placeholder.png' WHERE passport IS NULL OR passport = '';

-- ---------------------------------------------------------------------
-- 8) Verify
-- ---------------------------------------------------------------------
SELECT tablename FROM pg_tables WHERE tablename IN
  ('spring_staff','spring_attendance','spring_staff_attendance','spring_auditlogs','spring_result_history')
ORDER BY tablename;
