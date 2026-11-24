-- List ALL policies on chat tables - this will show if RLS fix was applied
SELECT
    p.policyname,
    p.pcmd,
    p.policies,
    p.psecuritiy as is_security
FROM pg_policy p
JOIN pg_class c ON p.objid = c.oid
JOIN pg_namespace n ON c.relnamespace = n.oid
WHERE n.nspname = 'public'
AND c.relname IN ('spring_chat_conversations', 'spring_chat_messages')
ORDER BY c.relname, p.policyname;

-- Also check if RLS is enabled
SELECT
    relname,
    relsecurity
FROM pg_class
WHERE relname IN ('spring_chat_conversations', 'spring_chat_messages');