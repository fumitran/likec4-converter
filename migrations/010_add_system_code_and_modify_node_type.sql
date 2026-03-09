-- Migration: Add system_code column and remove NOT NULL constraint from node_type
-- Date: 2026-01-26
-- Description: 
--   1. Add system_code column for easy filtering by system
--   2. Remove NOT NULL constraint from node_type
--   3. Split deployment_nodes into two types:
--      - instance_of = NULL: Infrastructure nodes (for common.deployment.c4)
--      - instance_of != NULL: Element deployment nodes (for <system>.deployment.c4)

-- Start transaction
BEGIN;

-- Step 1: Add system_code column
ALTER TABLE deployment_nodes 
ADD COLUMN system_code VARCHAR(50);

-- Step 2: Remove NOT NULL constraint from node_type
-- (PostgreSQL allows NULL by default once we recreate without NOT NULL)
ALTER TABLE deployment_nodes 
ALTER COLUMN node_type DROP NOT NULL;

-- Step 3: Create index on system_code for fast queries
CREATE INDEX idx_deployment_nodes_system_code ON deployment_nodes(system_code);

-- Step 4: Update existing data - extract system_code from instance_of
-- Pattern: 's_bpm.c_xxx' -> system_code = 'bpm'
UPDATE deployment_nodes 
SET system_code = SUBSTRING(instance_of FROM '^s_([^.]+)\.')
WHERE instance_of IS NOT NULL 
  AND instance_of LIKE 's_%';

-- Verify the changes
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'deployment_nodes'
  AND column_name IN ('node_type', 'system_code', 'instance_of')
ORDER BY ordinal_position;

-- Show sample data with system_code
SELECT 
    alias,
    node_type,
    system_code,
    instance_of,
    CASE 
        WHEN instance_of IS NULL THEN 'Infrastructure (for common.deployment.c4)'
        ELSE 'Element Deployment (for ' || system_code || '.deployment.c4)'
    END as usage_type
FROM deployment_nodes
WHERE instance_of IS NOT NULL OR parent_alias IS NULL
ORDER BY system_code NULLS FIRST, alias
LIMIT 20;

-- Commit transaction
COMMIT;

SELECT 'Migration 010 completed successfully - system_code added and node_type nullable' AS status;
