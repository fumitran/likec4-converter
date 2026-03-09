-- Migration: Remove name_display column from deployment_nodes table
-- Date: 2026-01-26
-- Description: Remove unused name_display column (only alias is used in DSL generation)

-- Start transaction
BEGIN;

-- Drop the name_display column
ALTER TABLE deployment_nodes 
DROP COLUMN IF EXISTS name_display;

-- Verify the changes
SELECT 
    column_name,
    data_type,
    column_default,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'deployment_nodes'
ORDER BY ordinal_position;

-- Commit transaction
COMMIT;

SELECT 'Migration 007 completed successfully - name_display column removed' AS status;
