-- Check if there's a user_id column or auth_user_id column
SELECT 
    column_name,
    data_type
FROM information_schema.columns
WHERE table_name = 'spring_settings'
AND table_schema = 'public'
ORDER BY ordinal_position;
