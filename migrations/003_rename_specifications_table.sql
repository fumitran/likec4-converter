-- Migration: Rename specifications table to likec4_specifications
-- Date: 2026-01-25
-- Description: Rename table to avoid naming conflicts and be more explicit
-- NOTE: This migration is only needed if you already ran migration 002 with old table name

-- Check if old table exists
DO $$ 
BEGIN
    IF EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'specifications'
    ) THEN
        -- Rename table
        ALTER TABLE specifications RENAME TO likec4_specifications;
        
        -- Rename indexes
        ALTER INDEX IF EXISTS idx_specifications_type 
            RENAME TO idx_likec4_specifications_type;
        
        ALTER INDEX IF EXISTS idx_specifications_name 
            RENAME TO idx_likec4_specifications_name;
        
        ALTER INDEX IF EXISTS idx_specifications_active 
            RENAME TO idx_likec4_specifications_active;
        
        ALTER INDEX IF EXISTS idx_specifications_properties 
            RENAME TO idx_likec4_specifications_properties;
        
        -- Rename unique constraint
        ALTER TABLE likec4_specifications 
            RENAME CONSTRAINT specifications_spec_type_name_key 
            TO likec4_specifications_spec_type_name_key;
        
        RAISE NOTICE 'Table renamed from specifications to likec4_specifications';
    ELSE
        RAISE NOTICE 'Table specifications does not exist, no action needed';
    END IF;
END $$;

-- Verify
SELECT 
    'Table rename completed successfully' AS status,
    COUNT(*) AS total_specs
FROM likec4_specifications;
