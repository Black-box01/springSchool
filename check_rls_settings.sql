-- Check RLS on spring_settings
SELECT relname, relsecurity 
FROM pg_class 
WHERE relname = 'spring_settings';

-- Check policies on spring_settings
SELECT tablename, policyname, cmd, roles, polenforcerowlevel
FROM pg_policies 
WHERE tablename = 'spring_settings';

-- Check RLS on spring_class_specific_fees
SELECT relname, relsecurity 
FROM pg_class 
WHERE relname = 'spring_class_specific_fees';

-- Check policies on spring_class_specific_fees
SELECT tablename, policyname, cmd, roles, polenforcerowlevel
FROM pg_policies 
WHERE tablename = 'spring_class_specific_fees';
