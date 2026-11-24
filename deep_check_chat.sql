-- Step 1: Full table definition check
SELECT
    column_name,
    data_type,
    column_default,
    is_nullable,
    column_id
FROM information_schema.columns
WHERE table_name = 'spring_chat_conversations'
ORDER BY ordinal_position;

-- Step 2: Check if there's a DEFAULT GUID missing
SELECT
    pg_class.relname as table_name,
    pg_attribute.attname as column_name,
    pg_default.adsrc as default_expression
FROM pg_attribute
LEFT JOIN pg_default ON pg_attribute.attrelid = pg_default.adroid AND pg_attribute.attnum = pg_default.adnum
JOIN pg_class ON pg_attribute.attrelid = pg_class.oid
JOIN pg_namespace ON pg_class.relnamespace = pg_namespace.oid
WHERE pg_class.relname = 'spring_chat_conversations'
AND pg_attribute.attnum > 0
AND NOT pg_attribute.attisdropped
ORDER BY pg_attribute.attnum;