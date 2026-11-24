-- Check spring_classfees table schema
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'spring_classfees'
AND table_schema = 'public'
ORDER BY ordinal_position;

-- Check current data
SELECT * FROM spring_classfees ORDER BY id;
