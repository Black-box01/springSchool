-- Check table structure
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_name = 'spring_class_specific_fees';

-- Check constraints
SELECT conname, contype, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conrelid = 'spring_class_specific_fees'::regclass;

-- Check current data
SELECT * FROM spring_class_specific_fees;
