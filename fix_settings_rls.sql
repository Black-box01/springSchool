-- Fix RLS on spring_settings
ALTER TABLE spring_settings ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "settings_anon_all" ON spring_settings;
DROP POLICY IF EXISTS "settings_authed_all" ON spring_settings;

-- Create permissive policies for all operations
CREATE POLICY "settings_anon_all" ON spring_settings FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "settings_authed_all" ON spring_settings FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Fix RLS on spring_class_specific_fees
ALTER TABLE spring_class_specific_fees ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "class_fees_anon_all" ON spring_class_specific_fees;
DROP POLICY IF EXISTS "class_fees_authed_all" ON spring_class_specific_fees;

-- Create permissive policies for all operations
CREATE POLICY "class_fees_anon_all" ON spring_class_specific_fees FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "class_fees_authed_all" ON spring_class_specific_fees FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Verify policies
SELECT tablename, policyname, cmd, roles 
FROM pg_policies 
WHERE tablename IN ('spring_settings', 'spring_class_specific_fees')
ORDER BY tablename, policyname;
