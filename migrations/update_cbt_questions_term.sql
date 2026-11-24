-- Safe migration script to handle exact table name casing for CBT questions

DO $$
DECLARE
  obj_table TEXT;
BEGIN
  -- Find exact table name for objective CBT questions
  SELECT table_name INTO obj_table
  FROM information_schema.tables
  WHERE table_schema = 'public'
    AND LOWER(table_name) = LOWER('spring_cbtQuestions');

  IF obj_table IS NOT NULL THEN
    -- Ensure term column exists
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS term TEXT DEFAULT ''''', obj_table);

    -- Update existing rows with current term from spring_settings
    EXECUTE format('
      WITH current_settings AS (
        SELECT term FROM spring_settings ORDER BY id DESC LIMIT 1
      )
      UPDATE %I
      SET term = (SELECT term FROM current_settings)
      WHERE term IS NULL OR term = '''';
    ', obj_table);

    RAISE NOTICE 'Updated table % successfully', obj_table;
  ELSE
    RAISE NOTICE 'Table spring_cbtQuestions not found';
  END IF;
END $$;

-- Same for completion and essay tables if they exist
DO $$
DECLARE
  comp_table TEXT;
  essay_table TEXT;
BEGIN
  SELECT table_name INTO comp_table
  FROM information_schema.tables
  WHERE table_schema = 'public' AND LOWER(table_name) = LOWER('spring_cbt_completion');

  IF comp_table IS NOT NULL THEN
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS term TEXT DEFAULT ''''', comp_table);
    EXECUTE format('
      WITH current_settings AS (
        SELECT term FROM spring_settings ORDER BY id DESC LIMIT 1
      )
      UPDATE %I SET term = (SELECT term FROM current_settings) WHERE term IS NULL OR term = '''';
    ', comp_table);
  END IF;

  SELECT table_name INTO essay_table
  FROM information_schema.tables
  WHERE table_schema = 'public' AND LOWER(table_name) = LOWER('spring_cbt_essay');

  IF essay_table IS NOT NULL THEN
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS term TEXT DEFAULT ''''', essay_table);
    EXECUTE format('
      WITH current_settings AS (
        SELECT term FROM spring_settings ORDER BY id DESC LIMIT 1
      )
      UPDATE %I SET term = (SELECT term FROM current_settings) WHERE term IS NULL OR term = '''';
    ', essay_table);
  END IF;
END $$;
