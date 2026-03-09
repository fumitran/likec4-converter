-- Migration: Add code field to elements and deployment_path to relationships
-- Date: 2026-01-24
-- Description: Schema updates required for LikeC4 converter

-- 1. Add 'code' field to elements table
-- This field stores the system/container code (e.g., 'bpm', 'apigee')
ALTER TABLE elements 
ADD COLUMN IF NOT EXISTS code VARCHAR(50);

-- Create index on code for faster lookups
CREATE INDEX IF NOT EXISTS idx_elements_code ON elements(code);

-- 2. Add 'deployment_path' field to relationships table
-- This field stores the array of intermediate gateway/proxy element IDs
ALTER TABLE relationships 
ADD COLUMN IF NOT EXISTS deployment_path TEXT[];

-- 3. Example data updates (uncomment and modify as needed)
-- Update system codes
-- UPDATE elements SET code = 'bpm' WHERE name_display = 'BPM' AND type = 'system';
-- UPDATE elements SET code = 'apigee' WHERE name_display = 'Apigee' AND type = 'system';
-- UPDATE elements SET code = 'ecm' WHERE name_display = 'ECM' AND type = 'system';
-- UPDATE elements SET code = 'fpt_ai' WHERE name_display = 'FPT AI' AND type = 'system';
-- UPDATE elements SET code = 'mft' WHERE name_display = 'MFT' AND type = 'system';

-- Example: Add deployment path to a relationship
-- This creates a route: source -> gateway1 -> gateway2 -> target
-- UPDATE relationships 
-- SET deployment_path = ARRAY['gateway_element_id_1', 'gateway_element_id_2']
-- WHERE source_id = 'source_element_id' 
--   AND target_id = 'target_element_id';

-- 4. Verify changes
SELECT 'Migration completed successfully' AS status;

-- Check elements table
SELECT column_name, data_type, character_maximum_length, is_nullable
FROM information_schema.columns
WHERE table_name = 'elements' AND column_name = 'code';

-- Check relationships table
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'relationships' AND column_name = 'deployment_path';
