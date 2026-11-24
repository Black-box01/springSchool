-- Check spring_class_specific_fees table schema
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'spring_class_specific_fees'
AND table_schema = 'public'
ORDER BY ordinal_position;

-- Check current data
SELECT * FROM spring_class_specific_fees ORDER BY class_name;
