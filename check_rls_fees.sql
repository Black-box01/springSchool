-- Check RLS status
SELECT relname, relsecurity 
FROM pg_class 
WHERE relname = 'spring_class_specific_fees';

-- Check policies
SELECT * FROM pg_policies 
WHERE tablename = 'spring_class_specific_fees';

-- Test update manually
UPDATE spring_class_specific_fees 
SET next_term_fees = 10000 
WHERE class_name = 'Creche'
RETURNING *;
