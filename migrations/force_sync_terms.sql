-- Run this in Supabase SQL Editor to check what terms exist in spring_settings vs spring_cbtQuestions

SELECT 'spring_settings' AS source, term FROM spring_settings
UNION ALL
SELECT 'spring_cbtQuestions', term FROM spring_cbtQuestions;

-- If you want to force all questions to match the current settings term immediately, run this:
UPDATE spring_cbtQuestions
SET term = (SELECT term FROM spring_settings ORDER BY id DESC LIMIT 1);

UPDATE spring_cbt_completion
SET term = (SELECT term FROM spring_settings ORDER BY id DESC LIMIT 1);

UPDATE spring_cbt_essay
SET term = (SELECT term FROM spring_settings ORDER BY id DESC LIMIT 1);
