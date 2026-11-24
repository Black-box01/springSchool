-- =====================================================================
-- PLATFORM EXPANSION 1/5: Staff directory upgrade, assignments, secretary
-- Copy and paste this ENTIRE script into the Supabase SQL Editor and RUN.
-- Existing live tables are ALTERed (never dropped). New tables follow the
-- proven DROP-if-exists + CREATE convention (all names lowercase).
--
-- STORAGE: also create a private-or-public bucket named 'staff_passport'
-- (Storage -> New bucket -> staff_passport, public read) for staff photos.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) spring_staff — add the full profile fields the admin creates
--    (NAME, SEX, ADDRESS, CLASS, DESIGNATION, SUBJECT,
--     EMAIL, PHONE NUMBER, PROFILE PIC, ADMISSION NUMBER) plus portal linkage.
--    staff_no has been replaced by admission_number.
-- ---------------------------------------------------------------------

ALTER TABLE spring_staff ADD COLUMN IF NOT EXISTS sex TEXT;
ALTER TABLE spring_staff ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE spring_staff ADD COLUMN IF NOT EXISTS class_assigned TEXT;      -- display class (homeroom)
ALTER TABLE spring_staff ADD COLUMN IF NOT EXISTS designation TEXT;         -- e.g. 'Teacher', 'Security', 'Secretary'
ALTER TABLE spring_staff ADD COLUMN IF NOT EXISTS subjects TEXT[] DEFAULT '{}'; -- subjects taught
ALTER TABLE spring_staff ADD COLUMN IF NOT EXISTS department TEXT DEFAULT 'Academic'; -- 'Academic' | 'Non-Academic'
ALTER TABLE spring_staff ADD COLUMN IF NOT EXISTS profile_pic TEXT;         -- file path in staff_passport bucket
ALTER TABLE spring_staff ADD COLUMN IF NOT EXISTS auth_user_id UUID;        -- Supabase auth.users id
ALTER TABLE spring_staff ADD COLUMN IF NOT EXISTS qr_payload TEXT;          -- {"staffId":..,"name":..,"role":..}
-- status semantics widen: 'active' | 'suspended' | 'blocked' (legacy 'inactive' tolerated)

-- Admission number: manually assigned by administrator, distinct from staff_no/login email
ALTER TABLE spring_staff ADD COLUMN IF NOT EXISTS admission_number TEXT;

-- Optional uniqueness: a staff admission number should identify one person.
-- Uncomment the next line ONLY if your school guarantees every admission
-- number is unique and no NULLs will be inserted for existing rows.
-- CREATE UNIQUE INDEX IF NOT EXISTS uq_staff_admission_number ON spring_staff (admission_number);

-- ---------------------------------------------------------------------
-- 2) spring_staff_assignments — recreate table to align with refactor
--    This section drops and recreates the assignments table cleanly.
-- ---------------------------------------------------------------------

-- Drop the table entirely (handles any constraints, indexes, etc. via CASCADE)
DROP TABLE IF EXISTS spring_staff_assignments CASCADE;

CREATE TABLE spring_staff_assignments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  staff_id UUID NOT NULL REFERENCES spring_staff(id) ON DELETE CASCADE,
  class TEXT NOT NULL,
  subject TEXT,                                -- NULL = all subjects (class teacher)
  assignment_type TEXT NOT NULL DEFAULT 'subject_teacher', -- 'class_teacher' | 'subject_teacher'
  academic_session TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT uq_staff_assignment UNIQUE (staff_id, class, subject, assignment_type, academic_session)
);
CREATE INDEX idx_spring_staff_assign_staff ON spring_staff_assignments(staff_id);
CREATE INDEX idx_spring_staff_assign_class ON spring_staff_assignments(class);

-- ---------------------------------------------------------------------
-- 3) spring_secretaryauth — secretary role emails (read-only dashboard access)
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS spring_secretaryauth CASCADE;
CREATE TABLE spring_secretaryauth (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- 4) Verify
-- ---------------------------------------------------------------------
SELECT column_name FROM information_schema.columns
WHERE table_name = 'spring_staff'
ORDER BY column_name;
SELECT tablename FROM pg_tables
WHERE tablename IN ('spring_staff_assignments','spring_secretaryauth')
ORDER BY tablename;