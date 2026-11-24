-- Check current RLS policies on chat tables
SELECT
    n.nspname as schema_name,
    c.relname as table_name,
    p.policyname,
    p.pcmd as command,
    p.policies as roles
FROM pg_policy p
JOIN pg_class c ON p.pgclass = c.oid
JOIN pg_namespace n ON c.relnamespace = n.oid
WHERE n.nspname = 'public'
AND c.relname IN ('spring_chat_conversations', 'spring_chat_messages')
ORDER BY c.relname, p.policyname;