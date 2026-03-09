-- Data Migration Helper: Update existing view records to use system aliases
-- Date: 2026-01-28
-- Description: Helper script to update existing view data if system codes need to be converted to aliases
-- Note: Run this AFTER running 014_change_views_system_code_to_alias.sql

-- Check current data (before migration)
SELECT 
    system_alias,
    view_type,
    view_name,
    title
FROM views
ORDER BY system_alias, view_type, view_name;

-- Example: Update system aliases if needed
-- Uncomment and modify based on your actual system code to alias mappings

-- Update BPM system views
-- UPDATE views 
-- SET system_alias = 's_bpm' 
-- WHERE system_alias = 'bpm';

-- Update ECM system views
-- UPDATE views 
-- SET system_alias = 's_ecm' 
-- WHERE system_alias = 'ecm';

-- Update MFT system views
-- UPDATE views 
-- SET system_alias = 's_mft' 
-- WHERE system_alias = 'mft';

-- Add more updates as needed for your systems
-- UPDATE views 
-- SET system_alias = 's_<system_name>' 
-- WHERE system_alias = '<old_system_code>';

-- Verify after migration
SELECT 
    system_alias,
    view_type,
    view_name,
    title,
    COUNT(*) as count
FROM views
GROUP BY system_alias, view_type, view_name, title
HAVING COUNT(*) > 1;  -- Should return 0 rows (no duplicates)

-- Check all views are properly referenced
SELECT 
    v.system_alias,
    v.view_type,
    v.view_name,
    e.alias as element_alias,
    e.code as element_code,
    CASE 
        WHEN e.alias IS NULL THEN 'Missing System'
        WHEN v.system_alias = e.alias THEN 'OK'
        ELSE 'Mismatch'
    END as status
FROM views v
LEFT JOIN elements e ON v.system_alias = e.alias AND e.type = 'system'
ORDER BY status DESC, v.system_alias;
