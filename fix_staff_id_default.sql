-- Fix spring_staff id column default value
-- Run this in Supabase SQL Editor to add DEFAULT gen_random_uuid() to spring_staff.id
-- This fixes the "null value in column "id" of relation "spring_staff" violates not-null constraint" error

ALTER TABLE spring_staff
  ALTER COLUMN id SET DEFAULT gen_random_uuid();

-- Verify
SELECT column_name, column_default, is_nullable
FROM information_schema.columns
WHERE table_name = 'spring_staff' AND column_name = 'id';