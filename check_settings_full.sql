-- Check complete spring_settings schema
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'spring_settings'
AND table_schema = 'public'
ORDER BY ordinal_position;

-- Check current data
SELECT * FROM spring_settings;
