-- =====================================================================
-- spring_staff — store each staff member's admission number
-- Copy and paste this ENTIRE script into the Supabase SQL Editor and RUN.
-- Idempotent: the column is only added when it does not exist yet.
--
-- What it controls:
--   The school gives every staff member an Admission Number (distinct from
--   staff_no / login email). It is stored on spring_staff.admission_number
--   and is set/changed only by the administrator in the Admin Dashboard ->
--   Staff Accounts create / edit form. Staff can see their own admission
--   number on their portal Profile page but cannot change it there.
-- =====================================================================

ALTER TABLE spring_staff
  ADD COLUMN IF NOT EXISTS admission_number TEXT;

COMMENT ON COLUMN spring_staff.admission_number IS
  'Staff admission number assigned by the school/administrator. Distinct from staff_no and from the login email.';

-- Optional uniqueness: a staff admission number should identify one person.
-- Uncomment the next line ONLY if your school guarantees every admission
-- number is unique and no NULLs will be inserted for existing rows.
-- CREATE UNIQUE INDEX IF NOT EXISTS uq_staff_admission_number ON spring_staff (admission_number);

-- ---------------------------------------------------------------------
-- Verify
-- ---------------------------------------------------------------------
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'spring_staff' AND column_name = 'admission_number';
