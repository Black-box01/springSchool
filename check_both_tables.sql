-- Check BOTH tables side by side
SELECT 'spring_classfees' as table_name, count(*) as row_count FROM spring_classfees
UNION ALL
SELECT 'spring_class_specific_fees', count(*) FROM spring_class_specific_fees;

-- Show data from both
SELECT 'spring_classfees_data' as section, row_to_json(t) FROM (SELECT * FROM spring_classfees) t;
SELECT 'spring_class_specific_fees_data' as section, row_to_json(t) FROM (SELECT * FROM spring_class_specific_fees) t;
