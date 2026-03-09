# Database Setup Guide

## Prerequisites

- PostgreSQL 12+
- Database with existing `elements` and `relationships` tables

## Schema Requirements

The converter expects the following schema structure:

### Elements Table

```sql
CREATE TABLE IF NOT EXISTS elements (
  id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  code VARCHAR(50),                        -- NEW FIELD (required)
  alias VARCHAR(255),
  name_display VARCHAR(255) NOT NULL,
  type VARCHAR(50) NOT NULL,               -- 'system', 'container', 'database', etc.
  parent_alias VARCHAR(255),                  -- References elements(alias)
  description TEXT,
  status VARCHAR(50) DEFAULT 'planned',
  tags TEXT[],
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by VARCHAR(255)
);
```

### Relationships Table

```sql
CREATE TABLE IF NOT EXISTS relationships (
  id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  source_id VARCHAR(255) NOT NULL,         -- References elements(id)
  target_id VARCHAR(255),                  -- References elements(id)
  type VARCHAR(255) NOT NULL,              -- 'sync', 'async', etc.
  description TEXT,
  status VARCHAR(50) DEFAULT 'active',
  notes TEXT,
  tags TEXT[],
  properties JSONB DEFAULT '{}',
  use_api VARCHAR(255),
  deployment_path TEXT[],                  -- NEW FIELD (optional)
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by VARCHAR(255),
  
  CONSTRAINT check_no_self_reference CHECK (target_id IS NULL OR source_id <> target_id),
  UNIQUE (source_id, target_id, use_api)
);
```

## Migration Steps

### Step 1: Run Migration

```bash
# Navigate to project root
cd /path/to/likec4-converter

# Run migration script
psql -h localhost -U your_username -d your_database -f migrations/001_add_code_and_deployment_path.sql
```

### Step 2: Populate System Codes

Update existing systems with their codes:

```sql
-- Update system codes
UPDATE elements 
SET code = 'bpm' 
WHERE name_display = 'BPM' AND type = 'system';

UPDATE elements 
SET code = 'apigee' 
WHERE name_display = 'Apigee' AND type = 'system';

UPDATE elements 
SET code = 'ecm' 
WHERE name_display = 'ECM' AND type = 'system';

UPDATE elements 
SET code = 'fpt_ai' 
WHERE name_display = 'FPT AI' AND type = 'system';

UPDATE elements 
SET code = 'mft' 
WHERE name_display = 'MFT' AND type = 'system';
```

### Step 3: Configure Deployment Paths (Optional)

Add deployment routing for relationships that go through gateways:

```sql
-- Example: BPM -> F5 Gateway -> FPT AI
UPDATE relationships 
SET deployment_path = ARRAY['f5_gateway_element_id']
WHERE source_id = 'bpm_container_id' 
  AND target_id = 'fpt_ai_container_id';

-- Example: System A -> Gateway 1 -> Gateway 2 -> System B
UPDATE relationships 
SET deployment_path = ARRAY['gateway_1_id', 'gateway_2_id']
WHERE source_id = 'system_a_container_id' 
  AND target_id = 'system_b_container_id';
```

## Verification Queries

### Check Systems with Codes

```sql
SELECT id, code, name_display, type
FROM elements
WHERE type = 'system'
ORDER BY code;
```

Expected output:
```
     id      | code  | name_display |  type  
-------------+-------+--------------+--------
 xxx-xxx-xx  | bpm   | BPM          | system
 xxx-xxx-xx  | apigee| Apigee       | system
 xxx-xxx-xx  | ecm   | ECM          | system
```

### Check Containers for a System

```sql
-- Get all containers for BPM system
SELECT c.id, c.name_display, c.type, c.technology
FROM elements c
INNER JOIN elements s ON c.parent_id = s.id
WHERE s.code = 'bpm'
ORDER BY c.name_display;
```

### Check Relationships

```sql
-- Get all relationships from BPM containers
SELECT 
  r.id,
  s.name_display AS source,
  t.name_display AS target,
  r.type,
  r.description,
  r.deployment_path
FROM relationships r
INNER JOIN elements s ON r.source_id = s.id
INNER JOIN elements t ON r.target_id = t.id
WHERE s.parent_id IN (
  SELECT id FROM elements WHERE code = 'bpm' AND type = 'system'
)
ORDER BY s.name_display;
```

### Check Deployment Paths

```sql
-- Find relationships with deployment routing
SELECT 
  s.name_display AS source,
  t.name_display AS target,
  r.deployment_path,
  array_length(r.deployment_path, 1) AS path_length
FROM relationships r
INNER JOIN elements s ON r.source_id = s.id
INNER JOIN elements t ON r.target_id = t.id
WHERE r.deployment_path IS NOT NULL 
  AND array_length(r.deployment_path, 1) > 0;
```

## Data Integrity Checks

### Find Systems Without Codes

```sql
-- Systems that need code field populated
SELECT id, name_display, type
FROM elements
WHERE type = 'system' AND (code IS NULL OR code = '');
```

### Find Orphaned Containers

```sql
-- Containers without valid parent
SELECT c.id, c.name_display, c.parent_id
FROM elements c
LEFT JOIN elements p ON c.parent_id = p.id
WHERE c.type = 'container' 
  AND c.parent_id IS NOT NULL 
  AND p.id IS NULL;
```

### Find Invalid Relationships

```sql
-- Relationships with missing source or target
SELECT r.id, r.source_id, r.target_id
FROM relationships r
LEFT JOIN elements s ON r.source_id = s.id
LEFT JOIN elements t ON r.target_id = t.id
WHERE s.id IS NULL OR t.id IS NULL;
```

## Troubleshooting

### Issue: "System with code 'xxx' not found"

**Solution:** Check if system exists with code:
```sql
SELECT * FROM elements WHERE code = 'xxx' AND type = 'system';
```

If not found, update the system with correct code:
```sql
UPDATE elements 
SET code = 'xxx' 
WHERE name_display = 'System Name' AND type = 'system';
```

### Issue: Missing relationships

**Solution:** Check relationship status:
```sql
SELECT COUNT(*), status
FROM relationships
GROUP BY status;
```

Only `active` relationships are converted. To include others, modify the status:
```sql
UPDATE relationships 
SET status = 'active' 
WHERE status = 'inactive' AND id = 'relationship_id';
```

### Issue: Empty .c4 files

**Solution:** Verify system has containers:
```sql
SELECT COUNT(*) 
FROM elements 
WHERE parent_id = (SELECT id FROM elements WHERE code = 'bpm' AND type = 'system');
```

If count is 0, check parent_id values are correctly set.

## Best Practices

1. **Always backup before migration:**
   ```bash
   pg_dump -h localhost -U username -d database > backup_$(date +%Y%m%d).sql
   ```

2. **Use transactions for bulk updates:**
   ```sql
   BEGIN;
   UPDATE elements SET code = 'bpm' WHERE ...;
   UPDATE elements SET code = 'apigee' WHERE ...;
   COMMIT;
   ```

3. **Test with one system first:**
   ```bash
   curl -X POST http://localhost:3000/api/convert/bpm
   ```

4. **Verify generated files:**
   ```bash
   ls -la Likec4Mono/s_bpm/
   cat Likec4Mono/s_bpm/bpm.model.c4
   ```
