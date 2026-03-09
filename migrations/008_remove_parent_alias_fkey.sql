-- Migration: Remove foreign key constraint on parent_alias
-- Date: 2026-01-26
-- Description: Remove FK constraint to allow more flexibility in data management

-- Start transaction
BEGIN;

-- Drop the foreign key constraint on parent_alias
ALTER TABLE deployment_nodes 
DROP CONSTRAINT IF EXISTS deployment_nodes_parent_alias_fkey;

-- Verify the constraints
SELECT
    conname AS constraint_name,
    contype AS constraint_type,
    pg_get_constraintdef(oid) AS constraint_definition
FROM pg_constraint
WHERE conrelid = 'deployment_nodes'::regclass
ORDER BY contype, conname;

-- Commit transaction
COMMIT;

SELECT 'Migration 008 completed successfully - parent_alias FK removed' AS status;
