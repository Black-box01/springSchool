-- Check spring_chat_conversations table structure
SELECT column_name, data_type, column_default, is_nullable
FROM information_schema.columns
WHERE table_name = 'spring_chat_conversations'
ORDER BY ordinal_position;

-- Check for triggers
SELECT trigger_name, event_manipulation, action_statement, action_timing
FROM information_schema.triggers
WHERE event_object_table = 'spring_chat_conversations';

-- Check current policies
SELECT tablename, policyname, cmd, roles
FROM pg_policies
WHERE schemaname = 'public'
AND tablename IN ('spring_chat_conversations', 'spring_chat_messages')
ORDER BY tablename, policyname;