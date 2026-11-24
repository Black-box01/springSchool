-- Fix spring_staff_assignments id column default value
ALTER TABLE spring_staff_assignments
  ALTER COLUMN id SET DEFAULT gen_random_uuid();

-- Verify
SELECT column_name, column_default, is_nullable
FROM information_schema.columns
WHERE table_name = 'spring_staff_assignments' AND column_name = 'id';