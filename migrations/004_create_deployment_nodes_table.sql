-- Migration: Create deployment_nodes table
-- Date: 2026-01-26
-- Description: Table for storing deployment node hierarchy (environment, zone, vm, kubernetes, etc.)
-- Note: node_type values should reference likec4_specifications table where spec_type = 'deploymentNode'

CREATE TABLE IF NOT EXISTS deployment_nodes (
    -- Primary identification (human-readable alias)
    alias VARCHAR(100) PRIMARY KEY,
    
    -- Display info
    title VARCHAR(500),                      -- Optional title override for DSL output
    
    -- Node Type
    node_type VARCHAR(50),                   -- 'environment', 'zone', 'vm', 'kubernetes', 'docker', etc.
    system_code VARCHAR(50),                 -- System code for filtering (e.g., 'bpm', 'ecm', 'mft')
    
    -- Hierarchy
    parent_alias VARCHAR(100),               -- Reference to parent deployment_node alias
    alias_path VARCHAR(1000),                -- Full path from root: 'UAT/MB/INTERNAL_DEV/k8s'
    sort_order INTEGER DEFAULT 0,            -- Display order within same parent
    
    -- Instance relationship (single element alias)
    instance_of VARCHAR(255),                -- Element alias that is deployed in this node
                                             -- e.g., 'c_ms010_bpmdn_file'
    
    -- Optional info
    description TEXT,
    tags TEXT[],                             -- Tags for filtering/grouping
    
    -- Status
    status VARCHAR(50) DEFAULT 'active',     -- 'active', 'inactive', 'planned'
    
    -- Audit fields
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    updated_by VARCHAR(255),
    
    -- Constraints
    CONSTRAINT check_no_self_reference CHECK (alias != parent_alias)
);

-- Indexes for performance
CREATE INDEX idx_deployment_nodes_parent_alias ON deployment_nodes(parent_alias);
CREATE INDEX idx_deployment_nodes_node_type ON deployment_nodes(node_type);
CREATE INDEX idx_deployment_nodes_status ON deployment_nodes(status);
CREATE INDEX idx_deployment_nodes_alias_path ON deployment_nodes(alias_path);
CREATE INDEX idx_deployment_nodes_instance_of ON deployment_nodes(instance_of);
CREATE INDEX idx_deployment_nodes_system_code ON deployment_nodes(system_code);

-- Function to auto-generate alias_path
CREATE OR REPLACE FUNCTION update_deployment_node_alias_path()
RETURNS TRIGGER AS $$
DECLARE
    parent_path VARCHAR(1000);
BEGIN
    -- If no parent, alias_path is just the alias
    IF NEW.parent_alias IS NULL THEN
        NEW.alias_path := NEW.alias;
    ELSE
        -- Get parent's alias_path
        SELECT alias_path INTO parent_path
        FROM deployment_nodes
        WHERE alias = NEW.parent_alias;
        
        -- Build new alias_path
        IF parent_path IS NOT NULL THEN
            NEW.alias_path := parent_path;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update alias_path on INSERT or UPDATE
CREATE TRIGGER trigger_update_deployment_node_alias_path
    BEFORE INSERT OR UPDATE OF alias, parent_alias
    ON deployment_nodes
    FOR EACH ROW
    EXECUTE FUNCTION update_deployment_node_alias_path();

-- Function to update child alias_paths when parent changes
CREATE OR REPLACE FUNCTION update_child_deployment_node_paths()
RETURNS TRIGGER AS $$
BEGIN
    -- Update all children's alias_path recursively
    IF OLD.alias_path IS DISTINCT FROM NEW.alias_path THEN
        UPDATE deployment_nodes
        SET alias_path = NEW.alias_path || '/' || alias
        WHERE parent_alias = NEW.alias;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to cascade path updates to children
CREATE TRIGGER trigger_update_child_deployment_node_paths
    AFTER UPDATE OF alias_path
    ON deployment_nodes
    FOR EACH ROW
    WHEN (OLD.alias_path IS DISTINCT FROM NEW.alias_path)
    EXECUTE FUNCTION update_child_deployment_node_paths();

-- Example data (based on common.deployment.uat.c4)
INSERT INTO deployment_nodes (alias, node_type, parent_alias, sort_order) VALUES
    ('UAT', 'environment', NULL, 1),
    ('MB', 'zone', 'UAT', 1),
    ('DMZ_DEV', 'zone', 'MB', 1),
    ('INTERNAL_DEV', 'zone', 'MB', 2),
    ('BRANCH', 'zone', 'MB', 3),
    ('FPT_MB_PRIVATE_COULD', 'zone', 'UAT', 2),
    ('apigee_vm', 'vm', 'INTERNAL_DEV', 1),
    ('k8s', 'kubernetes', 'INTERNAL_DEV', 2),
    ('vm_ecm_service_01', 'vm', 'INTERNAL_DEV', 3),
    ('vm_ecm_dctm_01', 'vm', 'INTERNAL_DEV', 4),
    ('vm_ecm_dctm_db_01', 'vm', 'INTERNAL_DEV', 5),
    ('vm_ecm_dctm_nas_01', 'vm', 'INTERNAL_DEV', 6),
    ('vm_ecm_service_02', 'vm', 'INTERNAL_DEV', 7),
    ('vm_ecm_dctm_02', 'vm', 'INTERNAL_DEV', 8),
    ('vm_ecm_dctm_db_02', 'vm', 'INTERNAL_DEV', 9),
    ('vm_ecm_dctm_nas_02', 'vm', 'INTERNAL_DEV', 10),
    ('FPT_PILOT_AI', 'vm', 'FPT_MB_PRIVATE_COULD', 1);

-- Update specific nodes with titles
UPDATE deployment_nodes SET title = '10.1.29.157_ecm-service-corp02' WHERE alias = 'vm_ecm_service_01';
UPDATE deployment_nodes SET title = '10_1_29_156_vm_ecm_service_02' WHERE alias = 'vm_ecm_service_02';

-- Example: Add instance_of relationships (uncomment after elements have alias field)
-- UPDATE deployment_nodes SET instance_of = 'f5_apigee' WHERE alias = 'DMZ_DEV';
-- UPDATE deployment_nodes SET instance_of = 'c_ms010_bpmdn_file' WHERE alias = 'k8s';

-- Verify the migration
SELECT 
    alias,
    node_type,
    parent_alias,
    alias_path,
    sort_order
FROM deployment_nodes
ORDER BY alias_path, sort_order;

SELECT 'Migration 004 completed successfully' AS status;
