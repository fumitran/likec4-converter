-- Migration: Convert view paths to aliases only
-- This script converts includeElements and includeDeploymentNodes from full paths to aliases only
-- 
-- Before: includeElements = ["bpm.api_gateway", "bpm.db_user"]
-- After:  includeElements = ["api_gateway", "db_user"]
-- 
-- Before: includeDeploymentNodes = ["prod/prod_mb/vm1", "uat/uat_mb/vm2"]
-- After:  includeDeploymentNodes = ["vm1", "vm2"]
--
-- Created: 2026-01-28

BEGIN;

-- Backup existing data
CREATE TABLE IF NOT EXISTS views_backup_20260128 AS 
SELECT * FROM views;

-- Function to extract alias from element path (e.g., "bpm.api_gateway" -> "api_gateway")
CREATE OR REPLACE FUNCTION extract_element_alias(full_path TEXT)
RETURNS TEXT AS $$
BEGIN
    -- If path contains dot, return part after last dot
    IF position('.' IN full_path) > 0 THEN
        RETURN substring(full_path from position('.' IN reverse(full_path)) + 1);
    END IF;
    -- Otherwise return as-is
    RETURN full_path;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to extract alias from deployment node path (e.g., "prod/prod_mb/vm1" -> "vm1")
CREATE OR REPLACE FUNCTION extract_node_alias(full_path TEXT)
RETURNS TEXT AS $$
BEGIN
    -- If path contains slash, return part after last slash
    IF position('/' IN full_path) > 0 THEN
        RETURN substring(full_path from position('/' IN reverse(full_path)) + 1);
    END IF;
    -- Otherwise return as-is
    RETURN full_path;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Update logical views: convert includeElements to aliases only
UPDATE views
SET include_elements = (
    SELECT array_agg(extract_element_alias(elem))
    FROM unnest(include_elements) AS elem
)
WHERE view_type = 'logical'
  AND include_elements IS NOT NULL
  AND array_length(include_elements, 1) > 0;

-- Update deployment views: convert includeDeploymentNodes to aliases only
UPDATE views
SET include_deployment_nodes = (
    SELECT array_agg(extract_node_alias(node))
    FROM unnest(include_deployment_nodes) AS node
)
WHERE view_type = 'deployment'
  AND include_deployment_nodes IS NOT NULL
  AND array_length(include_deployment_nodes, 1) > 0;

-- Verify the changes
SELECT 
    'logical' as view_type,
    COUNT(*) as total_views,
    COUNT(CASE WHEN include_elements IS NOT NULL THEN 1 END) as views_with_elements
FROM views
WHERE view_type = 'logical'
UNION ALL
SELECT 
    'deployment' as view_type,
    COUNT(*) as total_views,
    COUNT(CASE WHEN include_deployment_nodes IS NOT NULL THEN 1 END) as views_with_nodes
FROM views
WHERE view_type = 'deployment';

-- Show sample data after migration
SELECT 
    id,
    system_alias,
    view_type,
    view_name,
    include_elements,
    include_deployment_nodes
FROM views
LIMIT 5;

COMMIT;

-- To rollback if needed:
-- BEGIN;
-- TRUNCATE views;
-- INSERT INTO views SELECT * FROM views_backup_20260128;
-- COMMIT;
-- DROP TABLE views_backup_20260128;
