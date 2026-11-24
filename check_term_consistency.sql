SELECT 
    id, 
    subject, 
    term, 
    created_at 
FROM spring_cbtQuestions 
WHERE term IS NOT NULL AND term != '';
