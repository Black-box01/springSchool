-- Set all class-specific fees to 0
UPDATE spring_class_specific_fees 
SET next_term_fees = 0;

-- Verify the update
SELECT class_name, next_term_fees 
FROM spring_class_specific_fees 
ORDER BY class_name;
