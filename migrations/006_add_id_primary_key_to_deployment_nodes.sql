-- Migration: Add id as primary key to deployment_nodes table
-- Date: 2026-01-26
-- Description: Change deployment_nodes table structure to use 'id' as primary key and 'alias' as unique key

-- Start transaction
BEGIN;

-- Step 1: Add id column (SERIAL auto-increment)
ALTER TABLE deployment_nodes 
ADD COLUMN id SERIAL;

-- Step 2: Drop existing primary key on alias
ALTER TABLE deployment_nodes 
DROP CONSTRAINT IF EXISTS deployment_nodes_pkey;

-- Step 3: Set id as the new primary key
ALTER TABLE deployment_nodes 
ADD PRIMARY KEY (id);

-- Step 4: Add unique constraint on alias (to maintain uniqueness)
ALTER TABLE deployment_nodes 
ADD CONSTRAINT deployment_nodes_alias_unique UNIQUE (alias);

-- Verify the changes
SELECT 
    column_name,
    data_type,
    column_default,
    is_nullable,
    character_maximum_length
FROM information_schema.columns
WHERE table_name = 'deployment_nodes'
ORDER BY ordinal_position;

-- Show constraints
SELECT
    conname AS constraint_name,
    contype AS constraint_type,
    pg_get_constraintdef(oid) AS constraint_definition
FROM pg_constraint
WHERE conrelid = 'deployment_nodes'::regclass
ORDER BY contype, conname;

-- Commit transaction
COMMIT;

SELECT 'Migration 006 completed successfully - id is now primary key' AS status;
