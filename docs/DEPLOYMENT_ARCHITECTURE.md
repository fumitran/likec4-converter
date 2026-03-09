# Deployment Architecture Design

## 📋 Overview

Hệ thống deployment nodes được thiết kế để phân tách rõ ràng giữa **infrastructure** và **element deployment mappings**.

## 🏗️ Cấu trúc Deployment Nodes

### 1. Infrastructure Nodes (for `common.deployment.c4`)
- **Đặc điểm**: `instance_of = NULL`
- **Mục đích**: Định nghĩa cấu trúc infrastructure thuần (environment, zones, VMs, kubernetes clusters)
- **Render**: File `common.deployment.c4` ở root của Likec4Mono

**Ví dụ:**
```typescript
{
  alias: 'PROD',
  node_type: 'environment',
  instance_of: null,        // Infrastructure node
  system_code: null,
  children: [...]
}
```

### 2. Element Deployment Nodes (for `<system>.deployment.c4`)
- **Đặc điểm**: `instance_of != NULL`
- **Mục đích**: Map các elements vào deployment infrastructure
- **system_code**: Code của system (e.g., 'bpm', 'ecm', 'mft')
- **Render**: File `s_<system>/<system>.deployment.c4`

**Ví dụ:**
```typescript
{
  alias: 'prod-bpmkhdn',
  node_type: 'kubernetes-namespace',
  instance_of: 's_bpm.c_ms010_bpmdn_file_9f4fea',  // Element deployment
  system_code: 'bpm',                               // Extracted from instance_of
  parent_alias: 'prod-internal'
}
```

## 📊 Database Schema

### Table: `deployment_nodes`

```sql
CREATE TABLE deployment_nodes (
    id SERIAL PRIMARY KEY,                    -- Auto-increment ID
    alias VARCHAR(100) UNIQUE NOT NULL,       -- Human-readable identifier
    
    -- Type & System
    node_type VARCHAR(50),                    -- Optional: 'environment', 'zone', 'vm', etc.
    system_code VARCHAR(50),                  -- For filtering by system: 'bpm', 'ecm', 'mft'
    
    -- Hierarchy
    parent_alias VARCHAR(100),                -- Parent node (no FK constraint)
    alias_path VARCHAR(1000),                 -- Auto-generated path: 'PROD/MB/INTERNAL_PROD'
    sort_order INTEGER DEFAULT 0,
    
    -- Deployment Mapping
    instance_of VARCHAR(255),                 -- Element alias: 's_bpm.c_xxx'
    
    -- Metadata
    title VARCHAR(500),
    description TEXT,
    tags TEXT[],
    status VARCHAR(50) DEFAULT 'active',
    
    -- Audit
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    updated_by VARCHAR(255)
);

-- Indexes
CREATE INDEX idx_deployment_nodes_system_code ON deployment_nodes(system_code);
CREATE INDEX idx_deployment_nodes_instance_of ON deployment_nodes(instance_of);
CREATE INDEX idx_deployment_nodes_alias_path ON deployment_nodes(alias_path);
```

### Key Changes:
1. ✅ `id` là PRIMARY KEY thay vì `alias`
2. ✅ `node_type` nullable (không bắt buộc)
3. ✅ Thêm `system_code` để query nhanh
4. ✅ Bỏ FK constraint trên `parent_alias`

## 🔧 Services Architecture

### 1. C4CommonDeploymentService

**Mục đích**: Generate `common.deployment.c4` (infrastructure skeleton)

**Query**: 
```typescript
WHERE instance_of IS NULL AND status = 'active'
```

**Output**: 
```
deployment {
    environment PROD {
        zone MB {
            zone INTERNAL_PROD {
                kubernetes prod-internal {
                    title 'prod-internal 10.1.28'
                }
            }
        }
    }
}
```

### 2. C4DeploymentService

**Mục đích**: Generate `<system>.deployment.c4` files (model relationships + element deployment mappings + views)

**Methods**:
- `generateDeploymentFile(systemCode)`: Generate model + deployment mappings
- `generateDeploymentViewFile(systemCode)`: Generate deployment views

**Query**:
```typescript
WHERE system_code = 'bpm' AND status = 'active'
```

**Output** (`<system>.deployment.c4`):
```
include common.deployment.c4

model {
    extend s_bpm {
        // deployment relationships
        c_ms019 -[sync]-> c_ms021 {
            #relationship_kind_deployment
            title 'notify'
        }
    }
}

deployment {
    extend uat.uat_mb.uat_internal.uat_k8s {
        a = instanceOf s_bpm.c_ms019_bpmdn_loan
    }
}
```

## 🌐 API Endpoints

### Common Deployment

```bash
# Preview common.deployment.c4
POST /api/deployment/common/test-dsl

# Generate common.deployment.c4 file
POST /api/deployment/common/generate
```

### System Deployment

```bash
# Get available systems with deployment nodes
GET /api/deployment/systems
Response: ["bpm", "ecm", "mft", "apigee", "fpt_ai"]

# Generate system deployment files via ElementController
POST /api/element-system/:systemCode/write-files
Body: { "fileTypes": ["deployment"] }
```

### CRUD Operations

```bash
# Create deployment node
POST /api/deployment/nodes
Body: {
  "alias": "prod-bpmkhdn",
  "nodeType": "kubernetes-namespace",
  "systemCode": "bpm",                          # Optional, auto-extracted
  "parentAlias": "prod-internal",
  "instanceOf": "s_bpm.c_ms010_bpmdn_file_9f4fea",
  "sortOrder": 1
}

# Update deployment node
PUT /api/deployment/nodes/:alias

# Get node details
GET /api/deployment/nodes/:alias

# Delete node
DELETE /api/deployment/nodes/:alias
```

## 📁 File Structure

```
Likec4Mono/
├── common.deployment.c4              # Infrastructure skeleton (instance_of = NULL)
├── s_bpm/
│   └── bpm.deployment.c4             # BPM element deployments
├── s_ecm/
│   └── ecm.deployment.c4             # ECM element deployments
├── s_mft/
│   └── mft.deployment.c4             # MFT element deployments
└── s_apigee/
    └── apigee.deployment.c4          # Apigee element deployments
```

## 🎯 Usage Flow

### Step 1: Insert Infrastructure Nodes
```sql
INSERT INTO deployment_nodes (alias, node_type, parent_alias, sort_order) VALUES
    ('PROD', 'environment', NULL, 1),
    ('MB', 'zone', 'PROD', 1),
    ('INTERNAL_PROD', 'zone', 'MB', 1),
    ('prod-internal', 'kubernetes', 'INTERNAL_PROD', 1);
```

### Step 2: Insert Element Deployment Nodes
```sql
INSERT INTO deployment_nodes (alias, node_type, system_code, parent_alias, instance_of) VALUES
    ('prod-bpmkhdn', 'kubernetes-namespace', 'bpm', 'prod-internal', 's_bpm.c_ms010_bpmdn_file_9f4fea'),
    ('vm_ecm_01', 'vm', 'ecm', 'INTERNAL_PROD', 's_ecm.c_ecm_service_core_mcrs');
```

### Step 3: Generate Files
```bash
# Generate infrastructure
curl -X POST http://localhost:3000/api/deployment/common/generate

# Generate BPM deployment
curl -X POST http://localhost:3000/api/deployment/system/bpm/generate

# Generate ECM deployment
curl -X POST http://localhost:3000/api/deployment/system/ecm/generate
```

## 🔑 Key Benefits

1. ✅ **Separation of Concerns**: Infrastructure vs Element Deployment
2. ✅ **Easy Querying**: `system_code` index for fast filtering
3. ✅ **Flexibility**: No FK constraints allow any insert order
4. ✅ **Scalability**: Each system gets its own deployment file
5. ✅ **Maintainability**: Clear separation makes updates easier

## ❓ FAQs

### Q: Tại sao bỏ NOT NULL của node_type?
**A**: Element deployment nodes không nhất thiết cần node_type vì chúng chỉ là mapping. Infrastructure nodes mới cần node_type rõ ràng.

### Q: system_code được set như thế nào?
**A**: 
- Auto-extract từ `instance_of` pattern: `s_bpm.xxx` → `system_code = 'bpm'`
- Hoặc set manually khi create/update

### Q: File <system>.deployment.c4 có cần include common không?
**A**: Có! File system deployment luôn include `common.deployment.c4` để reference infrastructure.
