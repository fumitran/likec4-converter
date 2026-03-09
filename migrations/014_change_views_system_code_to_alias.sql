-- Migration: Change views.system_code to views.system_alias
-- Date: 2026-01-28
-- Description: Rename system_code column to system_alias in views table and update constraints

-- Step 1: Drop existing constraints
ALTER TABLE views DROP CONSTRAINT IF EXISTS "UQ_system_code_view_type_view_name";
DROP INDEX IF EXISTS "IDX_views_system_code";

-- Step 2: Rename column from system_code to system_alias
ALTER TABLE views RENAME COLUMN system_code TO system_alias;

-- Step 3: Recreate unique constraint with new column name
ALTER TABLE views ADD CONSTRAINT "UQ_system_alias_view_type_view_name" 
    UNIQUE (system_alias, view_type, view_name);

-- Step 4: Recreate index with new column name
CREATE INDEX "IDX_views_system_alias" ON views (system_alias);

-- Step 5: Add comment to column
COMMENT ON COLUMN views.system_alias IS 'System alias reference (e.g., s_bpm, s_ecm)';
