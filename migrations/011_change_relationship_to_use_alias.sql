-- Migration: Change relationships to use alias instead of ID
-- Created: 2026-01-26

-- Step 1: Add new columns
ALTER TABLE relationships 
ADD COLUMN IF NOT EXISTS source_alias VARCHAR(255),
ADD COLUMN IF NOT EXISTS target_alias VARCHAR(255);

-- Step 2: Populate new columns from existing data (join with elements table)
UPDATE relationships r
SET 
    source_alias = e.alias
FROM elements e
WHERE r.source_id = e.id;

UPDATE relationships r
SET 
    target_alias = e.alias
FROM elements e
WHERE r.target_id = e.id;

-- Step 3: Make source_alias NOT NULL after data migration
ALTER TABLE relationships 
ALTER COLUMN source_alias SET NOT NULL;

-- Step 4: Drop old constraints
ALTER TABLE relationships 
DROP CONSTRAINT IF EXISTS relationships_source_id_target_id_key,
DROP CONSTRAINT IF EXISTS relationships_check;

-- Step 5: Drop old foreign keys
ALTER TABLE relationships 
DROP CONSTRAINT IF EXISTS relationships_source_id_fkey,
DROP CONSTRAINT IF EXISTS relationships_target_id_fkey;

-- Step 6: Add new foreign keys
ALTER TABLE relationships 
ADD CONSTRAINT relationships_source_alias_fkey 
    FOREIGN KEY (source_alias) REFERENCES elements(alias),
ADD CONSTRAINT relationships_target_alias_fkey 
    FOREIGN KEY (target_alias) REFERENCES elements(alias);

-- Step 7: Add new constraints
ALTER TABLE relationships 
ADD CONSTRAINT relationships_source_alias_target_alias_key 
    UNIQUE (source_alias, target_alias),
ADD CONSTRAINT relationships_check 
    CHECK (target_alias IS NULL OR source_alias <> target_alias);

-- Step 8: Create indexes on new columns
CREATE INDEX IF NOT EXISTS idx_relationships_source_alias 
    ON relationships(source_alias);
CREATE INDEX IF NOT EXISTS idx_relationships_target_alias 
    ON relationships(target_alias);

-- Step 9: Drop old columns (after verifying data migration)
ALTER TABLE relationships 
DROP COLUMN IF EXISTS source_id,
DROP COLUMN IF EXISTS target_id;

-- Step 10: Drop old indexes
DROP INDEX IF EXISTS idx_relationships_source_id;
DROP INDEX IF EXISTS idx_relationships_target_id;
