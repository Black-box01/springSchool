-- First check what's in the table
SELECT * FROM spring_class_specific_fees;

-- Check table structure
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_name = 'spring_class_specific_fees';

-- If empty, insert all class options with 0 fees (matching CLASS_OPTIONS exactly)
-- Try insert without ON CONFLICT
INSERT INTO spring_class_specific_fees (class_name, next_term_fees)
VALUES 
  ('Creche', 0),
  ('PreNursery1', 0),
  ('PreNursery2', 0),
  ('Nursery 1', 0),
  ('Nursery 2', 0),
  ('Nursery 3', 0),
  ('Year 1', 0),
  ('Year 2', 0),
  ('Year 3', 0),
  ('Year 4', 0),
  ('Year 5', 0),
  ('Year 6', 0);

-- Verify
SELECT class_name, next_term_fees 
FROM spring_class_specific_fees 
ORDER BY class_name;
