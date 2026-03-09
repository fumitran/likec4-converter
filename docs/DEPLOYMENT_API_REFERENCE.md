# Deployment Nodes API Reference

## Overview

Complete API reference for Deployment Nodes management and DSL generation.

---

## Test DSL Endpoint

### Test common.deployment.c4 DSL Content

**Endpoint:** `POST /api/deployment/common/test-dsl`

Test the DSL content that would be generated without writing to file. Perfect for testing and reviewing before actual generation.

**Request:**
```bash
curl -X POST http://localhost:3000/api/deployment/common/test-dsl
```

**Response:**
```json
{
  "success": true,
  "message": "Preview generated successfully",
  "content": "// Auto-generated...\n\ndeployment {\n    environment UAT {\n        ...\n    }\n}",
  "stats": {
    "lines": 125,
    "characters": 3456
  }
}
```

**Use Cases:**
- Review DSL structure before writing file
- Validate deployment node hierarchy
- Test changes without affecting files
- Debug DSL generation issues

---

## Generation Endpoint

### Generate common.deployment.c4 File

**Endpoint:** `POST /api/deployment/common/generate`

Generate and write `common.deployment.c4` file to disk.

**Request:**
```bash
curl -X POST http://localhost:3000/api/deployment/common/generate
```

**Response:**
```json
{
  "success": true,
  "message": "common.deployment.c4 file generated successfully",
  "file": "Likec4Mono/common.deployment.c4"
}
```

---

## Node Management

### 1. Get All Nodes (Tree Structure)

**Endpoint:** `GET /api/deployment/nodes`

Get all deployment nodes in hierarchical tree structure.

**Request:**
```bash
curl -X GET http://localhost:3000/api/deployment/nodes
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "alias": "UAT",
      "nameDisplay": "UAT Environment",
      "nodeType": "environment",
      "aliasPath": "UAT",
      "instanceOf": null,
      "children": [
        {
          "alias": "MB",
          "nameDisplay": "MB Zone",
          "nodeType": "zone",
          "aliasPath": "UAT/MB",
          "children": [...]
        }
      ]
    }
  ]
}
```

---

### 2. Search Nodes by Path

**Endpoint:** `GET /api/deployment/nodes/search?path={pattern}`

Search deployment nodes by alias_path pattern.

**Request:**
```bash
# Find all nodes under UAT/MB
curl -X GET "http://localhost:3000/api/deployment/nodes/search?path=UAT/MB"
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "alias": "INTERNAL_DEV",
      "nameDisplay": "Internal Development Zone",
      "nodeType": "zone",
      "parentAlias": "MB",
      "aliasPath": "UAT/MB/INTERNAL_DEV",
      "sortOrder": 2,
      "instanceOf": null,
      "status": "active"
    },
    {
      "alias": "k8s",
      "nameDisplay": "Kubernetes Cluster",
      "nodeType": "kubernetes",
      "parentAlias": "INTERNAL_DEV",
      "aliasPath": "UAT/MB/INTERNAL_DEV/k8s",
      "sortOrder": 2,
      "instanceOf": ["c_bpm1", "c_bpm2"],
      "status": "active"
    }
  ]
}
```

---

### 3. Get Node by Alias

**Endpoint:** `GET /api/deployment/nodes/:alias`

Get specific deployment node with its children.

**Request:**
```bash
curl -X GET http://localhost:3000/api/deployment/nodes/k8s
```

**Response:**
```json
{
  "success": true,
  "data": {
    "node": {
      "alias": "k8s",
      "nameDisplay": "Kubernetes Cluster",
      "nodeType": "kubernetes",
      "parentAlias": "INTERNAL_DEV",
      "aliasPath": "UAT/MB/INTERNAL_DEV/k8s",
      "instanceOf": ["c_ms010_bpmdn_file", "c_ms019_bpmdn_loan"],
      "status": "active"
    },
    "children": []
  }
}
```

---

### 4. Create Node

**Endpoint:** `POST /api/deployment/nodes`

Create new deployment node.

**Request:**
```bash
curl -X POST http://localhost:3000/api/deployment/nodes \
  -H "Content-Type: application/json" \
  -d '{
    "alias": "PROD",
    "nameDisplay": "Production Environment",
    "nodeType": "environment",
    "sortOrder": 2,
    "description": "Production environment for live systems"
  }'
```

**Required Fields:**
- `alias` - Unique identifier (alphanumeric, underscore)
- `nameDisplay` - Human readable name
- `nodeType` - Type from specifications (environment, zone, vm, kubernetes, etc.)

**Optional Fields:**
- `parentAlias` - Parent node alias (for nested structure)
- `title` - Optional title override
- `sortOrder` - Display order (default: 0)
- `instanceOf` - Array of element aliases
- `description` - Description text
- `tags` - Array of tags
- `status` - Status (active, inactive, planned)

**Response:**
```json
{
  "success": true,
  "message": "Deployment node created successfully",
  "data": {
    "alias": "PROD",
    "nameDisplay": "Production Environment",
    "nodeType": "environment",
    "aliasPath": "PROD",
    "sortOrder": 2,
    "status": "active"
  }
}
```

---

### 5. Update Node

**Endpoint:** `PUT /api/deployment/nodes/:alias`

Update existing deployment node.

**Request:**
```bash
curl -X PUT http://localhost:3000/api/deployment/nodes/k8s \
  -H "Content-Type: application/json" \
  -d '{
    "title": "K8s Cluster v1.28",
    "instanceOf": ["c_app1", "c_app2", "c_app3"]
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Deployment node updated successfully",
  "data": {
    "alias": "k8s",
    "title": "K8s Cluster v1.28",
    "instanceOf": ["c_app1", "c_app2", "c_app3"]
  }
}
```

---

### 6. Delete Node

**Endpoint:** `DELETE /api/deployment/nodes/:alias`

Delete deployment node (must not have children).

**Request:**
```bash
curl -X DELETE http://localhost:3000/api/deployment/nodes/test_vm
```

**Response:**
```json
{
  "success": true,
  "message": "Deployment node deleted successfully"
}
```

**Note:** Cannot delete nodes with children. Delete children first or use database cascade.

---

## Node Types

Node types are defined in `likec4_specifications` table where `spec_type = 'deploymentNode'`.

**Default Types:**
- `environment` - Top-level environment (UAT, PROD, etc.)
- `zone` - Network zone or region
- `vm` - Virtual Machine
- `kubernetes` - Kubernetes cluster
- `kubernetes-namespace` - Kubernetes namespace
- `f5` - F5 load balancer
- `docker` - Docker container
- `server` - Physical server
- `cluster` - Generic cluster

**Add Custom Types:**
```sql
INSERT INTO likec4_specifications (spec_type, name, display_order)
VALUES ('deploymentNode', 'cloud-run', 10);
```

---

## Workflow Examples

### Example 1: Create Complete Environment

```bash
# 1. Create environment
curl -X POST http://localhost:3000/api/deployment/nodes \
  -H "Content-Type: application/json" \
  -d '{"alias": "PROD", "nameDisplay": "Production", "nodeType": "environment"}'

# 2. Create zone
curl -X POST http://localhost:3000/api/deployment/nodes \
  -H "Content-Type: application/json" \
  -d '{"alias": "PROD_ZONE", "nameDisplay": "Production Zone", "nodeType": "zone", "parentAlias": "PROD"}'

# 3. Create kubernetes cluster
curl -X POST http://localhost:3000/api/deployment/nodes \
  -H "Content-Type: application/json" \
  -d '{"alias": "prod_k8s", "nameDisplay": "Production K8s", "nodeType": "kubernetes", "parentAlias": "PROD_ZONE"}'

# 4. Test DSL content
curl -X POST http://localhost:3000/api/deployment/common/test-dsl

# 5. Generate file
curl -X POST http://localhost:3000/api/deployment/common/generate
```

### Example 2: Update Instances

```bash
# Add applications to kubernetes node
curl -X PUT http://localhost:3000/api/deployment/nodes/prod_k8s \
  -H "Content-Type: application/json" \
  -d '{"instanceOf": ["c_web_app", "c_api_service", "c_worker"]}'

# Test changes
curl -X POST http://localhost:3000/api/deployment/common/test-dsl
```

---

## Error Responses

### 400 Bad Request
```json
{
  "success": false,
  "error": "alias, nameDisplay, and nodeType are required"
}
```

### 404 Not Found
```json
{
  "success": false,
  "error": "Deployment node with alias 'xyz' not found"
}
```

### 500 Internal Server Error
```json
{
  "success": false,
  "error": "Error message details"
}
```

---

## Testing

Use the provided test script:

```bash
./test-deployment-api.sh
```

This tests all endpoints including:
- ✅ Preview content
- ✅ Get all nodes
- ✅ Search by path
- ✅ Get single node
- ✅ Create node
- ✅ Update node
- ✅ Generate file
- ✅ Delete node
