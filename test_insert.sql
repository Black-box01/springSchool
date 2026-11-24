-- Verify RLS policies are in place
SELECT
    schemaname,
    tablename,
    policyname,
    cmd,
    roles,
    pgrest.is_police_admin(policyname) as is_admin
FROM pg_policies
WHERE schemaname = 'public'
AND tablename IN ('spring_chat_conversations', 'spring_chat_messages')
ORDER BY tablename, policyname;

-- Also check if gen_random_uuid extension is available
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Test insert without specifying id
INSERT INTO public.spring_chat_conversations
(pair_key, student_id, student_name, student_class, school_type, teacher_staff_id, school_label)
VALUES
('test-key:admin:test', 'test-student-id', 'Test Student', 'Test Class', 'admin', NULL, 'School Admin/Office')
RETURNING id, pair_key;

-- Clean up test
DELETE FROM public.spring_chat_conversations WHERE pair_key = 'test-key:admin:test';