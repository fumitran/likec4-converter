-- Migration: Change source_system_code to source_system_alias in relationships
-- Created: 2026-01-28
-- Purpose: Semantic change from storing system code to storing system alias

-- Step 1: Add new source_system_alias column
ALTER TABLE relationships 
ADD COLUMN IF NOT EXISTS source_system_alias VARCHAR(255);

-- Step 2: Migrate existing data if source_system_code exists
-- Note: This assumes source_system_code was storing codes like 'bpm', 'ecm', 'mft'
-- and we need to map them to system aliases from elements table
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'relationships' 
        AND column_name = 'source_system_code'
    ) THEN
        -- Copy data from source_system_code to source_system_alias
        -- This migration assumes the semantic will be handled at application level
        UPDATE relationships 
        SET source_system_alias = source_system_code
        WHERE source_system_code IS NOT NULL;
    END IF;
END $$;

-- Step 3: Create index on source_system_alias for fast queries
CREATE INDEX IF NOT EXISTS idx_relationships_source_system_alias 
    ON relationships(source_system_alias);

-- Step 4: Drop old source_system_code column if it exists
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'relationships' 
        AND column_name = 'source_system_code'
    ) THEN
        -- Drop old index first
        DROP INDEX IF EXISTS idx_relationships_source_system_code;
        
        -- Drop the column
        ALTER TABLE relationships DROP COLUMN source_system_code;
    END IF;
END $$;

-- Verification query
SELECT 
    'Migration 013 completed successfully' AS status,
    COUNT(*) FILTER (WHERE source_system_alias IS NOT NULL) AS relationships_with_system_alias,
    COUNT(*) AS total_relationships
FROM relationships;
