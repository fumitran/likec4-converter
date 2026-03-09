-- Create views table for view configurations
CREATE TABLE IF NOT EXISTS views (
    id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    system_code VARCHAR(50) NOT NULL,
    view_type VARCHAR(20) NOT NULL CHECK (view_type IN ('logical', 'deployment')),
    view_name VARCHAR(100) NOT NULL,
    title VARCHAR(255) NOT NULL,
    
    -- For Logical View
    root_element_alias VARCHAR(255),
    include_elements TEXT[],
    
    -- For Deployment View
    root_deployment_node_alias VARCHAR(255),
    include_deployment_nodes TEXT[],
    
    -- Common
    auto_layout VARCHAR(50) CHECK (auto_layout IN ('BottomTop', 'LeftRight', 'TopBottom', 'RightLeft')),
    is_active BOOLEAN DEFAULT true,
    display_order INT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    updated_by VARCHAR(255),
    
    -- Unique constraint
    CONSTRAINT uq_view_config UNIQUE (system_code, view_type, view_name)
);

-- Create indexes
CREATE INDEX idx_views_system_code ON views(system_code);
CREATE INDEX idx_views_view_type ON views(view_type);

-- Add comment
COMMENT ON TABLE views IS 'Configuration for LikeC4 views (logical and deployment)';

-- Migrate existing hardcoded views to DB
-- BPM System - Deployment Views
INSERT INTO views (system_code, view_type, view_name, title, root_deployment_node_alias, include_deployment_nodes, is_active, display_order)
VALUES 
('bpm', 'deployment', 'UAT', 'BPM - Deployment architect view - UAT', 'UAT', 
 ARRAY['UAT.MB', 'UAT.MB.DMZ_DEV', 'UAT.MB.INTERNAL_DEV', 'UAT.MB.INTERNAL_DEV.k8s'], 
 true, 1),
('bpm', 'deployment', 'PROD', 'BPM - Deployment architect view - PROD', 'PROD', 
 ARRAY['PROD.MB', 'PROD.MB.DMZ_PROD', 'PROD.MB.INTERNAL_PROD', 'PROD.MB.INTERNAL_PROD.prod-internal'], 
 true, 2);

-- BPM System - Logical Views
INSERT INTO views (system_code, view_type, view_name, title, root_element_alias, include_elements, auto_layout, is_active, display_order)
VALUES 
('bpm', 'logical', 'SystemContext', 'BPM - System context', 's_bpm', 
 ARRAY['s_bpm', 's_mft'], 
 'BottomTop', true, 1),
('bpm', 'logical', 'ContainerView', 'BPM - Container view', 's_bpm', 
 ARRAY['s_bpm', 's_bpm.c_ms019_bpmdn_loan_37563', 's_bpm.c_ms021_bpmdn_origin_23743', 's_bpm.c_bpm_f5', 's_mft', 's_mft.c_mft_gateway_0a3bae'], 
 'LeftRight', true, 2);
