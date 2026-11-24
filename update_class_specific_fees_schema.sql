-- Expand spring_class_specific_fees to match spring_classfees structure
-- Run this in Supabase SQL Editor

-- Drop existing columns (keep class_name which is required)
ALTER TABLE spring_class_specific_fees
DROP COLUMN IF EXISTS id;

-- Add all the fee columns that currently exist in spring_classfees
ALTER TABLE spring_class_specific_fees
ADD COLUMN IF NOT EXISTS creche DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS prenursery1 DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS prenursery2 DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS nursery1 DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS nursery2 DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS year1 DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS year2 DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS year3 DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS year4 DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS year5 DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS year6 DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS clubFee DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS prenursery1uniform TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS prenursery2uniform TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS nurseryuniform TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS yearuniform TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS partyfee TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS prenursery1textbook TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS prenursery2textbook TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS nursery1textbook TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS nursery2textbook TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS year1textbook TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS year2textbook TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS year3textbook TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS year4textbook TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS year5textbook TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS year6textbook TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS prenursery1exercisebook TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS prenursery2exercisebook TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS nurseryexercisebook TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS yearexercisebook TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS year6exercisebook TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS excursionfees TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS admissionForm TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS tuitionFee TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS learningResources TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS lessonFee TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS afterSchoolCare TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS busFee TEXT DEFAULT '';

-- Create a unique index on class_name to prevent duplicates
CREATE UNIQUE INDEX IF NOT EXISTS uq_class_specific_class_name
ON spring_class_specific_fees(class_name);

-- Update updated_at column
ALTER TABLE spring_class_specific_fees
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_class_specific_class_name
ON spring_class_specific_fees(class_name);

-- Verify schema
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'spring_class_specific_fees'
AND table_schema = 'public'
ORDER BY ordinal_position;