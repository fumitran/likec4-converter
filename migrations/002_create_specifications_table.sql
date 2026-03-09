-- Migration: Create likec4_specifications table
-- Date: 2026-01-25
-- Description: Add likec4_specifications table for managing LikeC4 specs (elements, deploymentNodes, relationships, tags)

-- 1. Create likec4_specifications table
CREATE TABLE IF NOT EXISTS likec4_specifications (
  id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  
  -- Core fields
  spec_type VARCHAR(50) NOT NULL CHECK (spec_type IN ('element', 'deploymentNode', 'relationship', 'tag')),
  name VARCHAR(100) NOT NULL,
  description TEXT,
  
  -- Style and properties (JSONB for flexibility)
  style JSONB,
  properties JSONB DEFAULT '{}',
  
  -- Metadata
  is_active BOOLEAN DEFAULT true,
  display_order INT,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by VARCHAR(255),
  
  CONSTRAINT uq_spec_type_name UNIQUE(spec_type, name)
);

-- 2. Create indexes
CREATE INDEX IF NOT EXISTS idx_likec4_specifications_type ON likec4_specifications(spec_type);
CREATE INDEX IF NOT EXISTS idx_likec4_specifications_name ON likec4_specifications(name);
CREATE INDEX IF NOT EXISTS idx_likec4_specifications_active ON likec4_specifications(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_likec4_specifications_properties ON likec4_specifications USING gin(properties);

-- 3. Seed data from existing specs.c4

-- Element types
INSERT INTO likec4_specifications (spec_type, name, style, display_order) VALUES
('element', 'system', '{"color": "red", "shape": "rectangle"}', 1),
('element', 'subsystem', '{"color": "blue", "shape": "rectangle"}', 2),
('element', 'container', '{"color": "indigo", "shape": "rectangle"}', 3),
('element', 'service', '{"color": "indigo", "shape": "rectangle"}', 4),
('element', 'component', '{"color": "blue", "shape": "rectangle"}', 5),
('element', 'actor', '{"color": "green", "shape": "person"}', 6),
('element', 'database', '{"color": "amber", "shape": "cylinder"}', 7),
('element', 'storage', '{"color": "blue", "shape": "cylinder"}', 8),
('element', 'gateway', '{"icon": "aws:elastic-load-balancing"}', 9)
ON CONFLICT (spec_type, name) DO NOTHING;

-- DeploymentNode types
INSERT INTO likec4_specifications (spec_type, name, properties, style, display_order) VALUES
('deploymentNode', 'environment', '{}', NULL, 1),
('deploymentNode', 'zone', '{}', NULL, 2),
('deploymentNode', 'kubernetes', '{}', '{"color": "blue", "icon": "tech:kubernetes", "multiple": true}', 3),
('deploymentNode', 'kubernetes-namespace', '{}', '{"color": "blue", "icon": "tech:kubernetes", "multiple": true}', 4),
('deploymentNode', 'vm', '{"notation": "Virtual Machine", "technology": "VMware"}', NULL, 5),
('deploymentNode', 'f5', '{}', NULL, 6)
ON CONFLICT (spec_type, name) DO NOTHING;

-- Relationship types
INSERT INTO likec4_specifications (spec_type, name, display_order) VALUES
('relationship', 'sync', 1),
('relationship', 'async', 2)
ON CONFLICT (spec_type, name) DO NOTHING;

-- Tags
INSERT INTO likec4_specifications (spec_type, name, display_order) VALUES
('tag', 'relationship_kind_logical', 1),
('tag', 'relationship_kind_deployment', 2),
('tag', 'bfunction_ai_lending_corp', 3),
('tag', 'tech_db_oracle', 4)
ON CONFLICT (spec_type, name) DO NOTHING;

-- 4. Verify data
SELECT 
  spec_type,
  COUNT(*) as count
FROM likec4_specifications
GROUP BY spec_type
ORDER BY spec_type;

-- Expected output:
-- spec_type        | count
-- -----------------+-------
-- element          | 9
-- deploymentNode   | 6
-- relationship     | 2
-- tag              | 4

SELECT 'Migration completed successfully. likec4_specifications table created and seeded.' AS status;
