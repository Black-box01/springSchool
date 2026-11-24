@echo off
echo ==========================================
echo RLS Fix for Chat Tables
echo ==========================================
echo.
echo 1. First, check current policies:
echo   psql "postgresql://postgres:YOUR_PASSWORD@YOUR-PROJECT.supabase.co:5432/postgres" -c "
SELECT tablename, policyname, cmd, roles
FROM pg_policies
WHERE schemaname = 'public'
AND tablename IN ('spring_chat_conversations', 'spring_chat_messages')
ORDER BY tablename, policyname;
"
echo.
echo 2. If policies are missing or incorrect, run:
echo   psql "postgresql://postgres:YOUR_PASSWORD@YOUR-PROJECT.supabase.co:5432/postgres" -f src/api/spring_chat_rls_fix.sql
echo.
echo 3. Or run these SQL commands manually:
echo   ALTER TABLE public.spring_chat_conversations ENABLE ROW LEVEL SECURITY;
echo   DROP POLICY IF EXISTS "chat_convo_anon_all"     ON public.spring_chat_conversations;
echo   DROP POLICY IF EXISTS "chat_convo_authed_all"   ON public.spring_chat_conversations;
echo   CREATE POLICY "chat_convo_anon_all" ON public.spring_chat_conversations FOR ALL TO anon USING (true) WITH CHECK (true);
echo   CREATE POLICY "chat_convo_authed_all" ON public.spring_chat_conversations FOR ALL TO authenticated USING (true) WITH CHECK (true);
echo   ALTER TABLE public.spring_chat_messages ENABLE ROW LEVEL SECURITY;
echo   DROP POLICY IF EXISTS "chat_msg_anon_all"       ON public.spring_chat_messages;
echo   DROP POLICY IF EXISTS "chat_msg_authed_all"     ON public.spring_chat_messages;
echo   CREATE POLICY "chat_msg_anon_all" ON public.spring_chat_messages FOR ALL TO anon USING (true) WITH CHECK (true);
echo   CREATE POLICY "chat_msg_authed_all" ON public.spring_chat_messages FOR ALL TO authenticated USING (true) WITH CHECK (true);
echo.
pause