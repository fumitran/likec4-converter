-- Migration: Change instance_of from array to single value
-- Date: 2026-01-26
-- Description: Change instance_of column from TEXT[] array to VARCHAR single value

-- Start transaction
BEGIN;

-- Step 1: Create temporary column to hold first value from array
ALTER TABLE deployment_nodes 
ADD COLUMN instance_of_single VARCHAR(255);

-- Step 2: Migrate data - take first element from array if exists
UPDATE deployment_nodes 
SET instance_of_single = instance_of[1]
WHERE instance_of IS NOT NULL AND array_length(instance_of, 1) > 0;

-- Step 3: Drop old array column
ALTER TABLE deployment_nodes 
DROP COLUMN instance_of;

-- Step 4: Rename new column to instance_of
ALTER TABLE deployment_nodes 
RENAME COLUMN instance_of_single TO instance_of;

-- Verify the changes
SELECT 
    column_name,
    data_type,
    character_maximum_length,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'deployment_nodes'
  AND column_name = 'instance_of';

-- Show sample data
SELECT 
    alias,
    instance_of
FROM deployment_nodes
WHERE instance_of IS NOT NULL
LIMIT 10;

-- Commit transaction
COMMIT;

SELECT 'Migration 009 completed successfully - instance_of is now single value' AS status;
