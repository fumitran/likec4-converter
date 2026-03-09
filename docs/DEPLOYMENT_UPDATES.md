# Deployment Nodes - Updates

## 🎯 Changes Made

### 1. DeploymentNodeType → Specifications Reference

**Changed:** `DeploymentNode.ts`

**Before:**
```typescript
export enum DeploymentNodeType {
  ENVIRONMENT = 'environment',
  ZONE = 'zone',
  VM = 'vm',
  KUBERNETES = 'kubernetes',
  // ... hardcoded values
}
```

**After:**
```typescript
// Node types now reference likec4_specifications table
// where spec_type = 'deploymentNode'
@Column({ name: 'node_type', type: 'varchar', length: 50 })
nodeType: string; // Value from likec4_specifications
```

**Benefits:**
- ✅ Node types managed in database (like element types)
- ✅ Can add/edit types without code changes
- ✅ Consistent with other specifications
- ✅ Easier to maintain and extend

---

### 2. New API: Test DSL Content

**Added:** `POST /api/deployment/common/test-dsl`

Test and review DSL content before generating file.

**Usage:**
```bash
curl -X POST http://localhost:3000/api/deployment/common/test-dsl
```

**Response:**
```json
{
  "success": true,
  "message": "Preview generated successfully",
  "content": "// Auto-generated...\n\ndeployment {\n    environment UAT {\n        zone MB {\n            ...\n        }\n    }\n}",
  "stats": {
    "lines": 125,
    "characters": 3456
  }
}
```

**Benefits:**
- ✅ Test DSL structure before writing
- ✅ Validate node hierarchy
- ✅ Debug generation issues
- ✅ Review changes safely

---

## 📁 Files Modified

1. **src/entities/DeploymentNode.ts**
   - Removed `DeploymentNodeType` enum
   - Added comment: node_type references specifications
   - Kept `DeploymentNodeStatus` enum

2. **src/controllers/DeploymentNodeController.ts**
   - Added `previewDeploymentContent()` method
   - Returns DSL content without writing file

3. **src/routes/index.ts**
   - Added route: `POST /api/deployment/common/test-dsl`
   - Updated route: `POST /api/deployment/common/generate`

4. **migrations/004_create_deployment_nodes_table.sql**
   - Added note about spec_type reference

5. **test-deployment-api.sh**
   - Added Test 0: Preview content
   - Shows first 10 lines of DSL

6. **README.md**
   - Added preview API documentation
   - Added example with response

7. **docs/DEPLOYMENT_API_REFERENCE.md** (NEW)
   - Complete API reference
   - All endpoints documented
   - Examples and workflows

---

## 🗄️ Node Types in Database

Node types are stored in `likec4_specifications` table:

```sql
SELECT name FROM likec4_specifications 
WHERE spec_type = 'deploymentNode';
```

**Current Types:**
- environment
- zone
- kubernetes
- kubernetes-namespace
- vm
- f5

**Add New Type:**
```sql
INSERT INTO likec4_specifications (spec_type, name, display_order)
VALUES ('deploymentNode', 'docker', 10);
```

---

## 🚀 Workflow: Test Before Generate

### New Workflow (Recommended)

```bash
# 1. Create/update nodes
curl -X POST http://localhost:3000/api/deployment/nodes -d '{...}'

# 2. Test DSL content
curl -X POST http://localhost:3000/api/deployment/common/test-dsl | jq '.content'

# 3. Review the DSL output
# ... check if structure is correct ...

# 4. If good, generate file
curl -X POST http://localhost:3000/api/deployment/common/generate
```

### Old Workflow

```bash
# Generate directly (no test)
curl -X POST http://localhost:3000/api/deployment/common/generate
```

---

## 📊 API Endpoints Summary

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/deployment/common/test-dsl` | **NEW** Test DSL content |
| POST | `/api/deployment/common/generate` | Generate file |
| GET | `/api/deployment/nodes` | Get tree |
| GET | `/api/deployment/nodes/search` | Search by path |
| GET | `/api/deployment/nodes/:alias` | Get single node |
| POST | `/api/deployment/nodes` | Create node |
| PUT | `/api/deployment/nodes/:alias` | Update node |
| DELETE | `/api/deployment/nodes/:alias` | Delete node |

---

## 🧪 Testing

### Test Preview API

```bash
# Run all tests (includes new test DSL)
./test-deployment-api.sh

# Or test DSL only
curl -X POST http://localhost:3000/api/deployment/common/test-dsl | jq '.'
```

### Test Output Example

```
Test 0: Test common.deployment.c4 DSL content
POST http://localhost:3000/api/deployment/common/test-dsl
{
  "success": true,
  "message": "Preview generated successfully",
  "stats": {
    "lines": 75,
    "characters": 2134
  }
}
// Auto-generated on 2026-01-26 at 14:30:00
// Type: common_deployment
// System: infrastructure

deployment {
    environment UAT {
        zone MB {
... (truncated for brevity)
```

---

## 📖 Documentation

- **Quick Reference:** [DEPLOYMENT_API_REFERENCE.md](./docs/DEPLOYMENT_API_REFERENCE.md)
- **Full Feature Docs:** [DEPLOYMENT_NODES_FEATURE.md](./docs/DEPLOYMENT_NODES_FEATURE.md)
- **Quick Start:** [DEPLOYMENT_NODES_QUICKSTART.md](./DEPLOYMENT_NODES_QUICKSTART.md)
- **Main README:** [README.md](./README.md)

---

## ✅ Benefits Summary

### Before
- ❌ Node types hardcoded in enum
- ❌ No way to test DSL before generation
- ❌ Hard to add new node types
- ❌ Not consistent with other specs

### After
- ✅ Node types in database (likec4_specifications)
- ✅ Test DSL API to preview content
- ✅ Easy to add new node types (SQL INSERT)
- ✅ Consistent with element types, tags, etc.
- ✅ Better developer experience

---

## 🎉 Ready to Use!

All changes are backward compatible. Existing deployments continue to work.

### Quick Test

```bash
# 1. Test current structure
curl -X POST http://localhost:3000/api/deployment/common/test-dsl | jq '.content' | head -20

# 2. Add new node type
psql -c "INSERT INTO likec4_specifications (spec_type, name) VALUES ('deploymentNode', 'docker');"

# 3. Create node with new type
curl -X POST http://localhost:3000/api/deployment/nodes \
  -H "Content-Type: application/json" \
  -d '{"alias": "docker_host", "nameDisplay": "Docker Host", "nodeType": "docker"}'

# 4. Test again
curl -X POST http://localhost:3000/api/deployment/common/test-dsl | jq '.content'
```
