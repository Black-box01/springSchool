-- COMPLETE DIAGNOSTIC: Check everything about spring_chat_conversations
-- Run this ENTIRE script in Supabase SQL Editor

-- 1. Check table structure including defaults
SELECT
    a.attname as column_name,
    pg_catalog.format_type(a.atttypid, a.atttypmod) as data_type,
    pg_catalog.col_description(a.attrelid, a.attnum) as comment,
    d.adsrc as default_value,
    a.attnotnull as not_null,
    a.atttypid::regtype as type_oid
FROM pg_attribute a
LEFT JOIN pg_default d ON a.attrelid = d.adroid AND a.attnum = d.adnum
JOIN pg_class c ON a.attrelid = c.oid
JOIN pg_namespace n ON c.relnamespace = n.oid
WHERE c.relname = 'spring_chat_conversations'
AND a.attnum > 0
AND NOT a.attisdropped
ORDER BY a.attnum;

-- 2. Check if RLS is enabled
SELECT
    relname,
    relsecurity,
    reloptions
FROM pg_class
WHERE relname = 'spring_chat_conversations';

-- 3. Check ALL policies
SELECT
    schemaname,
    tablename,
    policyname,
    cmd,
    roles,
    polenforcerowlevel as rls_enabled
FROM pg_policies
WHERE schemaname = 'public'
AND tablename = 'spring_chat_conversations';

-- 4. Check triggers
SELECT
    trigger_name,
    event_manipulation,
    action_statement,
    action_timing
FROM information_schema.triggers
WHERE event_object_table = 'spring_chat_conversations';

-- 5. Test insert with explicit id
INSERT INTO public.spring_chat_conversations
(id, pair_key, student_id, student_name, student_class, school_type, teacher_staff_id, school_label)
VALUES
('00000000-0000-0000-0000-000000000001', 'test-key', 'test-student', 'Test Class', 'admin', NULL, 'School Admin/Office')
RETURNING id, pair_key;

-- 6. Test insert without id (should use default)
INSERT INTO public.spring_chat_conversations
(pair_key, student_id, student_name, student_class, school_type, teacher_staff_id, school_label)
VALUES
('test-key-2', 'test-student-2', 'Test Student 2', 'Test Class', 'admin', NULL, 'School Admin/Office')
RETURNING id, pair_key;