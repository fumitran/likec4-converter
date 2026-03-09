# Deployment Nodes Feature

## Overview

The Deployment Nodes feature allows you to define and manage deployment infrastructure in the database, then automatically generate the `common.deployment.c4` file from this data.

## Database Schema

### Table: `deployment_nodes`

```sql
CREATE TABLE deployment_nodes (
    alias VARCHAR(100) PRIMARY KEY,          -- Human-readable identifier
    name_display VARCHAR(255) NOT NULL,      -- Display name
    title VARCHAR(500),                      -- Optional title override
    node_type VARCHAR(50) NOT NULL,          -- environment, zone, vm, kubernetes, etc.
    parent_alias VARCHAR(100),               -- Parent node alias
    alias_path VARCHAR(1000),                -- Auto-generated: 'UAT/MB/INTERNAL_DEV/k8s'
    sort_order INTEGER DEFAULT 0,            -- Display order
    instance_of TEXT[],                      -- Array of element aliases
    description TEXT,
    tags TEXT[],
    status VARCHAR(50) DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    updated_by VARCHAR(255),
    
    FOREIGN KEY (parent_alias) REFERENCES deployment_nodes(alias) ON DELETE CASCADE
);
```

### Key Features

1. **Alias as Primary Key**: Human-readable identifiers (`UAT`, `MB`, `k8s`) instead of UUIDs
2. **Hierarchical Structure**: `parent_alias` creates tree structure
3. **Auto-generated Path**: `alias_path` is automatically maintained via triggers
4. **Instance Relationships**: `instance_of` array links to elements

## Installation

### 1. Run Migration

```bash
psql -h localhost -U your_username -d your_database \
  -f migrations/004_create_deployment_nodes_table.sql
```

This migration:
- Creates the `deployment_nodes` table
- Creates indexes for performance
- Creates triggers to auto-maintain `alias_path`
- Seeds example data from existing `common.deployment.uat.c4`

### 2. Verify Installation

```sql
-- Check table structure
\d deployment_nodes

-- View sample data
SELECT alias, name_display, node_type, parent_alias, alias_path
FROM deployment_nodes
ORDER BY alias_path, sort_order;
```

## Usage

### API Endpoints

#### 1. Generate common.deployment.c4

```bash
POST /api/deployment/generate
```

**Response:**
```json
{
  "success": true,
  "message": "common.deployment.c4 file generated successfully",
  "file": "Likec4Mono/common.deployment.c4"
}
```

#### 2. Get Deployment Tree

```bash
GET /api/deployment/nodes
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "alias": "UAT",
      "nameDisplay": "UAT",
      "nodeType": "environment",
      "aliasPath": "UAT",
      "children": [
        {
          "alias": "MB",
          "nameDisplay": "MB",
          "nodeType": "zone",
          "aliasPath": "UAT/MB",
          "children": [...]
        }
      ]
    }
  ]
}
```

#### 3. Search by Path Pattern

```bash
GET /api/deployment/nodes/search?path=UAT/MB
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "alias": "INTERNAL_DEV",
      "nameDisplay": "INTERNAL_DEV",
      "nodeType": "zone",
      "parentAlias": "MB",
      "aliasPath": "UAT/MB/INTERNAL_DEV",
      ...
    }
  ]
}
```

#### 4. Get Node by Alias

```bash
GET /api/deployment/nodes/:alias
```

#### 5. Create Node

```bash
POST /api/deployment/nodes

{
  "alias": "PROD",
  "nameDisplay": "Production Environment",
  "nodeType": "environment",
  "sortOrder": 2
}
```

#### 6. Update Node

```bash
PUT /api/deployment/nodes/:alias

{
  "nameDisplay": "Production Environment (Updated)",
  "title": "PROD Env",
  "instanceOf": ["c_app1", "c_app2"]
}
```

#### 7. Delete Node

```bash
DELETE /api/deployment/nodes/:alias
```

## Data Structure Examples

### Example 1: Environment Node

```sql
INSERT INTO deployment_nodes (alias, name_display, node_type, parent_alias, sort_order)
VALUES ('UAT', 'UAT', 'environment', NULL, 1);
```

**Result:**
- `alias`: `UAT`
- `alias_path`: `UAT` (auto-generated)

### Example 2: Nested Zones

```sql
INSERT INTO deployment_nodes (alias, name_display, node_type, parent_alias, sort_order) VALUES
    ('MB', 'MB', 'zone', 'UAT', 1),
    ('INTERNAL_DEV', 'INTERNAL_DEV', 'zone', 'MB', 2);
```

**Result:**
- `MB`: `alias_path` = `UAT/MB`
- `INTERNAL_DEV`: `alias_path` = `UAT/MB/INTERNAL_DEV`

### Example 3: VM with Instance

```sql
INSERT INTO deployment_nodes (
    alias, 
    name_display, 
    node_type, 
    parent_alias, 
    title,
    instance_of
) VALUES (
    'vm_ecm_service_01',
    'ECM Service VM 01',
    'vm',
    'INTERNAL_DEV',
    '10.1.29.157_ecm-service-corp02',
    ARRAY['c_ecm_service_core_mcrs']
);
```

### Example 4: Kubernetes with Multiple Instances

```sql
UPDATE deployment_nodes
SET instance_of = ARRAY[
    'c_ms010_bpmdn_file',
    'c_ms019_bpmdn_loan',
    'c_ms021_bpmdn_origin',
    'c_mft_gateway',
    'c_mft_web_admin'
]
WHERE alias = 'k8s';
```

## Generated Output

When you call `POST /api/deployment/generate`, the system generates:

```c4
// Auto-generated on 2026-01-26 at 10:30:00
// Type: common_deployment
// System: infrastructure

deployment {
    environment UAT {
        zone MB {
            zone DMZ_DEV {
                instanceOf f5_apigee
            }

            zone INTERNAL_DEV {
                vm apigee_vm {
                    instanceOf c_apigee
                }

                kubernetes k8s {
                    instanceOf c_ms010_bpmdn_file
                    instanceOf c_ms019_bpmdn_loan
                    instanceOf c_ms021_bpmdn_origin
                    instanceOf c_mft_gateway
                    instanceOf c_mft_web_admin
                }

                vm vm_ecm_service_01 {
                    title '10.1.29.157_ecm-service-corp02'

                    instanceOf c_ecm_service_core_mcrs
                }
            }

            zone BRANCH {
                instanceOf ai_lending_user
            }
        }

        zone FPT_MB_PRIVATE_COULD {
            vm FPT_PILOT_AI {
                instanceOf c_fpt_ai_read
            }
        }
    }
}
```

## Useful Queries

### Find all VMs in a zone

```sql
SELECT * FROM deployment_nodes
WHERE alias_path LIKE 'UAT/MB/INTERNAL_DEV/%'
  AND node_type = 'vm'
  AND status = 'active'
ORDER BY sort_order;
```

### Find nodes with instances

```sql
SELECT alias, name_display, node_type, instance_of
FROM deployment_nodes
WHERE instance_of IS NOT NULL
  AND array_length(instance_of, 1) > 0;
```

### Get full hierarchy for a node

```sql
WITH RECURSIVE node_tree AS (
    -- Base case: start with specific node
    SELECT * FROM deployment_nodes WHERE alias = 'k8s'
    UNION ALL
    -- Recursive case: get all children
    SELECT dn.* FROM deployment_nodes dn
    INNER JOIN node_tree nt ON dn.parent_alias = nt.alias
)
SELECT * FROM node_tree ORDER BY alias_path;
```

### Count nodes by type

```sql
SELECT node_type, COUNT(*) as count
FROM deployment_nodes
WHERE status = 'active'
GROUP BY node_type
ORDER BY count DESC;
```

## Best Practices

1. **Use Meaningful Aliases**: Choose clear, descriptive aliases like `UAT`, `INTERNAL_DEV`, `k8s`
2. **Set Sort Order**: Use `sort_order` to control display sequence
3. **Consistent Naming**: Follow a naming convention for similar node types
4. **Document Complex Setups**: Use `description` field for complex configurations
5. **Tag for Organization**: Use `tags` array to categorize nodes
6. **Filter by Path**: Use `alias_path LIKE 'pattern%'` for efficient filtering
7. **Status Management**: Set `status = 'inactive'` instead of deleting nodes

## Troubleshooting

### Issue: alias_path not updating

**Solution:** The triggers should handle this automatically. If not, you can manually update:

```sql
-- Rebuild all alias_paths
UPDATE deployment_nodes SET alias = alias;
```

### Issue: Circular reference error

**Solution:** Check that no node references itself as parent:

```sql
SELECT * FROM deployment_nodes WHERE alias = parent_alias;
```

### Issue: Orphaned nodes

**Solution:** Find nodes with invalid parent references:

```sql
SELECT dn1.*
FROM deployment_nodes dn1
LEFT JOIN deployment_nodes dn2 ON dn1.parent_alias = dn2.alias
WHERE dn1.parent_alias IS NOT NULL
  AND dn2.alias IS NULL;
```

## Migration from Manual Files

If you have existing `common.deployment.uat.c4` files, follow these steps:

1. **Parse existing structure** into table format
2. **Insert root nodes first** (environments)
3. **Insert children in order** (zones, then VMs/kubernetes)
4. **Add instanceOf relationships** after all nodes are created
5. **Generate and compare** output with original file
6. **Iterate until match** is achieved

## Future Enhancements

- [ ] Support for `extend` syntax in deployment
- [ ] Validation of `instance_of` references to `elements` table
- [ ] Bulk import from existing `.c4` files
- [ ] Visual tree editor UI
- [ ] Export to different formats (JSON, YAML)
- [ ] Diff comparison with previous versions
- [ ] Multi-environment support (separate files per env)
