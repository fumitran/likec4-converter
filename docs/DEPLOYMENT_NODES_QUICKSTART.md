# Deployment Nodes Quick Start Guide

## 🚀 Setup (5 minutes)

### 1. Run Migration

```bash
psql -h localhost -U your_username -d your_database \
  -f migrations/004_create_deployment_nodes_table.sql
```

This creates the `deployment_nodes` table and seeds example data.

### 2. Start Server

```bash
npm run dev
```

### 3. Generate File

```bash
curl -X POST http://localhost:3000/api/deployment/generate
```

Done! Check `Likec4Mono/common.deployment.c4`

---

## 📝 Common Operations

### View All Nodes

```bash
curl http://localhost:3000/api/deployment/nodes | jq '.'
```

### Create Environment

```bash
curl -X POST http://localhost:3000/api/deployment/nodes \
  -H "Content-Type: application/json" \
  -d '{
    "alias": "PROD",
    "nameDisplay": "Production",
    "nodeType": "environment"
  }'
```

### Create Zone

```bash
curl -X POST http://localhost:3000/api/deployment/nodes \
  -H "Content-Type: application/json" \
  -d '{
    "alias": "PROD_INTERNAL",
    "nameDisplay": "Production Internal Zone",
    "nodeType": "zone",
    "parentAlias": "PROD"
  }'
```

### Create VM with Applications

```bash
curl -X POST http://localhost:3000/api/deployment/nodes \
  -H "Content-Type: application/json" \
  -d '{
    "alias": "prod_app_vm_01",
    "nameDisplay": "App Server 01",
    "nodeType": "vm",
    "parentAlias": "PROD_INTERNAL",
    "title": "10.1.1.100",
    "instanceOf": ["c_app1", "c_app2"]
  }'
```

### Update Node

```bash
curl -X PUT http://localhost:3000/api/deployment/nodes/prod_app_vm_01 \
  -H "Content-Type: application/json" \
  -d '{
    "instanceOf": ["c_app1", "c_app2", "c_app3"]
  }'
```

### Search by Path

```bash
curl "http://localhost:3000/api/deployment/nodes/search?path=PROD" | jq '.'
```

### Regenerate File

```bash
curl -X POST http://localhost:3000/api/deployment/generate
```

---

## 🗄️ Direct SQL

### View Hierarchy

```sql
SELECT 
    alias,
    name_display,
    node_type,
    parent_alias,
    alias_path
FROM deployment_nodes
ORDER BY alias_path, sort_order;
```

### Find VMs in a Zone

```sql
SELECT * FROM deployment_nodes
WHERE alias_path LIKE 'UAT/MB/INTERNAL_DEV/%'
  AND node_type = 'vm';
```

### Nodes with Deployments

```sql
SELECT 
    alias,
    name_display,
    instance_of
FROM deployment_nodes
WHERE instance_of IS NOT NULL
  AND array_length(instance_of, 1) > 0;
```

---

## 📁 File Structure

```
deployment_nodes table
├── UAT (environment)
│   ├── MB (zone)
│   │   ├── DMZ_DEV (zone)
│   │   │   └── instanceOf: f5_apigee
│   │   ├── INTERNAL_DEV (zone)
│   │   │   ├── apigee_vm (vm)
│   │   │   ├── k8s (kubernetes)
│   │   │   │   └── instanceOf: [c_bpm1, c_bpm2, c_mft1]
│   │   │   └── vm_ecm_01 (vm)
│   │   │       └── instanceOf: c_ecm_service
│   │   └── BRANCH (zone)
│   └── FPT_MB_PRIVATE_COULD (zone)
│       └── FPT_PILOT_AI (vm)

Generates ↓

Likec4Mono/common.deployment.c4
```

---

## 🧪 Test

```bash
# Run all API tests
./test-deployment-api.sh
```

---

## 📚 More Info

- Full docs: `docs/DEPLOYMENT_NODES_FEATURE.md`
- Implementation details: `DEPLOYMENT_NODES_IMPLEMENTATION.md`
- Main README: `README.md`
