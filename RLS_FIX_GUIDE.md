================================================================================
CHAT RLS FIX - DIAGNOSTIC & FIX GUIDE
================================================================================

ISSUE: "null value in column 'id' of relation 'spring_chat_conversations' 
violates not-null constraint" when creating new chat threads.

ROOT CAUSE: Row Level Security (RLS) is enabled on spring_chat_conversations 
without permissive policies that allow INSERT operations. The DEFAULT gen_random_uuid()
is not being applied because RLS blocks the insert entirely.

DIAGNOSTIC STEPS (run in Supabase SQL Editor):

1. Check current table state and policies:
   psql "postgresql://postgres:PASSWORD@PROJECT.supabase.co:5432/postgres" < check_chat_table.sql

2. Verify RLS policies exist:
   psql "postgresql://postgres:PASSWORD@PROJECT.supabase.co:5432/postgres" < check_policies.sql

3. Test INSERT behavior:
   psql "postgresql://postgres:PASSWORD@PROJECT.supabase.co:5432/postgres" < test_insert.sql

EXPECTED OUTCOMES:
- check_chat_table.sql: Shows id column with DEFAULT gen_random_uuid() and NOT NULL
- check_policies.sql: Shows 4 policies (chat_convo_anon_all, chat_convo_authed_all, 
  chat_msg_anon_all, chat_msg_authed_all)
- test_insert.sql: Returns a UUID id for the new row

FIX APPLY STEPS:

================================================================================
STEP 1: Enable RLS and Add Permissive Policies
================================================================================

Run this ENTIRE script in Supabase SQL Editor:

-- ============================================================
-- STEP 1: Fix spring_chat_conversations RLS
-- ============================================================
ALTER TABLE public.spring_chat_conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "chat_convo_anon_all"     ON public.spring_chat_conversations;
DROP POLICY IF EXISTS "chat_convo_authed_all"   ON public.spring_chat_conversations;

CREATE POLICY "chat_convo_anon_all"
  ON public.spring_chat_conversations FOR ALL TO anon
  USING (true) WITH CHECK (true);

CREATE POLICY "chat_convo_authed_all"
  ON public.spring_chat_conversations FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

-- ============================================================
-- STEP 2: Fix spring_chat_messages RLS  
-- ============================================================
ALTER TABLE public.spring_chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "chat_msg_anon_all"       ON public.spring_chat_messages;
DROP POLICY IF EXISTS "chat_msg_authed_all"     ON public.spring_chat_messages;

CREATE POLICY "chat_msg_anon_all"
  ON public.spring_chat_messages FOR ALL TO anon
  USING (true) WITH CHECK (true);

CREATE POLICY "chat_msg_authed_all"
  ON public.spring_chat_messages FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

-- ============================================================
-- STEP 3: Verify policies were applied
-- ============================================================
SELECT tablename, policyname, cmd, roles
FROM pg_policies
WHERE schemaname = 'public'
AND tablename IN ('spring_chat_conversations', 'spring_chat_messages')
ORDER BY tablename, policyname;

-- ============================================================
-- STEP 4: Test that INSERT works now
-- ============================================================
INSERT INTO public.spring_chat_conversations 
(pair_key, student_id, student_name, student_class, school_type, teacher_staff_id, school_label)
VALUES 
('diagnostic-test-key', 'test-student-id', 'Test Student', 'Test Class', 'admin', NULL, 'School Admin/Office')
RETURNING id, pair_key;

-- ============================================================
-- STEP 5: Clean up test data
-- ============================================================
DELETE FROM public.spring_chat_conversations WHERE pair_key = 'diagnostic-test-key';

================================================================================
AFTER APPLYING THE FIX:
1. Try creating a new chat thread in the Messages page
2. The "New chat" button should work without errors
3. Conversations should load properly
================================================================================