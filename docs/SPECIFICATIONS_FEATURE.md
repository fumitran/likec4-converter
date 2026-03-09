# Specifications Feature - Technical Overview

## 🎯 Problem Statement

Previously, LikeC4 specifications (element types, deployment nodes, relationships, tags) were hardcoded in `shared/specs.c4` file. This made it difficult to:
- Dynamically add new element types
- Customize styles per organization
- Version control spec changes
- Query/manage specs programmatically

## ✅ Solution

Store specifications in PostgreSQL database with JSONB for flexibility, providing:
- ✅ RESTful API for CRUD operations
- ✅ Validation before save
- ✅ Dynamic generation of specs.c4 from database
- ✅ Full backwards compatibility

---

## 🗄️ Database Schema

### Table: likec4_specifications

```sql
CREATE TABLE likec4_specifications (
  id VARCHAR(255) PRIMARY KEY,
  spec_type VARCHAR(50) NOT NULL,      -- 'element', 'deploymentNode', 'relationship', 'tag'
  name VARCHAR(100) NOT NULL,
  description TEXT,
  style JSONB,                          -- {color, shape, icon, multiple}
  properties JSONB DEFAULT '{}',       -- {notation, technology, ...}
  is_active BOOLEAN DEFAULT true,
  display_order INT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by VARCHAR(255),
  
  UNIQUE(spec_type, name)
);
```

**Indexes:**
- `idx_likec4_specifications_type` on `spec_type`
- `idx_likec4_specifications_name` on `name`
- `idx_likec4_specifications_active` on `is_active` (filtered)
- `idx_likec4_specifications_properties` on `properties` (GIN)

---

## 📊 Data Model

### Element Specification

```json
{
  "id": "uuid",
  "specType": "element",
  "name": "system",
  "description": "System element type",
  "style": {
    "color": "red",
    "shape": "rectangle"
  },
  "properties": {},
  "isActive": true,
  "displayOrder": 1
}
```

### DeploymentNode Specification

```json
{
  "id": "uuid",
  "specType": "deploymentNode",
  "name": "kubernetes",
  "description": "Kubernetes cluster",
  "style": {
    "color": "blue",
    "icon": "tech:kubernetes",
    "multiple": true
  },
  "properties": {
    "notation": "K8s Cluster",
    "technology": "Kubernetes"
  },
  "isActive": true,
  "displayOrder": 3
}
```

### Relationship Specification

```json
{
  "id": "uuid",
  "specType": "relationship",
  "name": "sync",
  "description": "Synchronous communication",
  "properties": {},
  "isActive": true,
  "displayOrder": 1
}
```

### Tag Specification

```json
{
  "id": "uuid",
  "specType": "tag",
  "name": "relationship_kind_logical",
  "description": "Logical relationship tag",
  "isActive": true,
  "displayOrder": 1
}
```

---

## 🔧 Architecture Components

### 1. Entity Layer

**File:** `src/entities/Specification.ts`

TypeORM entity mapping to `likec4_specifications` table.

```typescript
@Entity({ name: 'likec4_specifications' })
@Unique(['spec_type', 'name'])
export class Specification {
  @PrimaryColumn() id: string;
  @Column() specType: SpecificationType;
  @Column() name: string;
  @Column('jsonb', { nullable: true }) style?: SpecificationStyle;
  @Column('jsonb') properties: SpecificationProperties;
  // ...
}
```

### 2. Validation Layer

**File:** `src/validators/SpecificationValidator.ts`

Validates specifications before save:
- Type-specific validation (element, deploymentNode, etc.)
- Style validation (color, shape, icon)
- Name uniqueness
- Property types

```typescript
const result = SpecificationValidator.validate(spec);
if (!result.valid) {
  throw new Error(result.errors.join(', '));
}
```

### 3. Service Layer

#### SpecificationService

**File:** `src/services/SpecificationService.ts`

CRUD operations for specifications:
- `findAll()` - Get all specs with filters
- `findById()` - Get by ID
- `create()` - Create with validation
- `update()` - Update with validation
- `delete()` - Soft/hard delete
- `bulkCreate()` - Bulk create

#### C4SpecificationService

**File:** `src/services/C4SpecificationService.ts`

Generate specs.c4 from database:
- `generateSpecificationFile()` - Build C4 DSL content
- `writeSpecificationFile()` - Write to disk
- `previewSpecificationFile()` - Preview without writing

### 4. Controller Layer

**File:** `src/controllers/SpecificationController.ts`

API endpoints handlers:
- GET `/api/specifications` - List all
- GET `/api/specifications/grouped` - Grouped by type
- POST `/api/specifications` - Create
- PUT `/api/specifications/:id` - Update
- DELETE `/api/specifications/:id` - Delete
- POST `/api/specifications/generate` - Generate file

---

## 🔄 Workflows

### Workflow 1: Create New Element Type

```
User → POST /api/specifications
     → SpecificationController.create()
     → SpecificationValidator.validate()
     → SpecificationService.create()
     → Database INSERT
     → Return created spec
```

### Workflow 2: Generate specs.c4

```
User → POST /api/specifications/generate
     → SpecificationController.generateFile()
     → C4SpecificationService.writeSpecificationFile()
     → Query active specs from DB
     → Group by type
     → Build C4 DSL content
     → Write to Likec4Mono/shared/specs.c4
     → Return success
```

### Workflow 3: Convert System with Specs

```
User → POST /api/convert/bpm?generateSpecs=true
     → ConverterController.convertSystem()
     → C4ConverterService.convertSystem()
     → (Optional) Generate specs.c4
     → Generate model.c4
     → Generate logical.c4
     → Generate deployment.c4
     → Return all files
```

---

## ✅ Validation Rules

### Element Validation

- Color: Valid color name or hex (#RRGGBB)
- Shape: rectangle, cylinder, person, queue, storage, browser, mobile
- Icon: Pattern `prefix:name` (tech:, aws:, azure:, gcp:)

### DeploymentNode Validation

- Multiple: Boolean
- Notation: String
- Technology: String
- Icon: Same as element

### Relationship Validation

- Name: Alphanumeric + hyphens + underscores

### Tag Validation

- Name: Alphanumeric + hyphens + underscores
- No spaces

---

## 🔀 Migration Strategy

### Phase 1: Add Table (Migration 002)

```sql
CREATE TABLE likec4_specifications (...);
INSERT INTO likec4_specifications ... (seed from specs.c4);
```

### Phase 2: Use Database

- API generates specs.c4 from database
- Converter optionally generates specs.c4
- Old specs.c4 file deprecated

### Phase 3: Full Migration

- All spec changes via API
- specs.c4 generated dynamically
- Version control database migrations

---

## 📈 Benefits

### For Developers
- ✅ Type-safe validation
- ✅ Programmatic access via API
- ✅ Easy to extend with new types

### For Architects
- ✅ Dynamic spec management
- ✅ No file editing required
- ✅ Centralized configuration

### For Organizations
- ✅ Custom branding (colors, icons)
- ✅ Standardized specs across projects
- ✅ Audit trail via database

---

## 🔮 Future Enhancements

### 1. Spec Versioning

```sql
ALTER TABLE likec4_specifications ADD COLUMN version INT DEFAULT 1;
ALTER TABLE likec4_specifications ADD COLUMN parent_version_id VARCHAR(255);
```

Track spec changes over time.

### 2. Organization-level Specs

```sql
ALTER TABLE likec4_specifications ADD COLUMN organization_id VARCHAR(255);
```

Multi-tenancy support.

### 3. Spec Templates

```sql
CREATE TABLE spec_templates (
  id VARCHAR(255) PRIMARY KEY,
  name VARCHAR(100),
  specs JSONB
);
```

Reusable spec sets.

### 4. Import/Export

```bash
# Export specs to JSON
GET /api/specifications/export

# Import from JSON
POST /api/specifications/import
```

### 5. Spec Inheritance

```json
{
  "specType": "element",
  "name": "microservice",
  "extends": "container",
  "style": {
    "icon": "tech:docker"
  }
}
```

---

## 🧪 Testing

### Unit Tests

```typescript
describe('SpecificationValidator', () => {
  it('should validate element with valid color', () => {
    const result = SpecificationValidator.validate({
      specType: 'element',
      name: 'test',
      style: { color: 'red' }
    });
    expect(result.valid).toBe(true);
  });
});
```

### Integration Tests

```typescript
describe('Specification API', () => {
  it('should create specification', async () => {
    const res = await request(app)
      .post('/api/specifications')
      .send({ specType: 'element', name: 'test' });
    expect(res.status).toBe(201);
  });
});
```

### End-to-End Tests

```bash
# Create spec
curl -X POST /api/specifications -d {...}

# Generate file
curl -X POST /api/specifications/generate

# Verify file exists
cat Likec4Mono/shared/specs.c4
```

---

## 📚 Related Documentation

- [SPECIFICATIONS_API.md](SPECIFICATIONS_API.md) - API documentation
- [DATABASE_SETUP.md](DATABASE_SETUP.md) - Database setup
- [README.md](../README.md) - Main documentation
- [QUICKSTART.md](../QUICKSTART.md) - Quick start guide

---

## 💡 Example Use Cases

### Use Case 1: Add Custom Element for Kafka

```bash
curl -X POST http://localhost:3000/api/specifications \
  -H "Content-Type: application/json" \
  -d '{
    "specType": "element",
    "name": "kafka-topic",
    "description": "Kafka topic",
    "style": {
      "color": "purple",
      "shape": "queue",
      "icon": "tech:kafka"
    }
  }'
```

### Use Case 2: Update System Color to Brand Color

```bash
curl -X PUT http://localhost:3000/api/specifications/system-id \
  -H "Content-Type: application/json" \
  -d '{
    "style": {
      "color": "#FF6B35"
    }
  }'
```

### Use Case 3: Bulk Import Custom Specs

```bash
curl -X POST http://localhost:3000/api/specifications/bulk \
  -H "Content-Type: application/json" \
  -d '[
    {"specType": "element", "name": "cache", "style": {"color": "orange"}},
    {"specType": "element", "name": "queue", "style": {"color": "purple"}},
    {"specType": "tag", "name": "microservices"}
  ]'
```

---

## 🎓 Key Takeaways

1. **Flexibility**: JSONB allows adding properties without schema changes
2. **Validation**: Always validate before save to maintain data integrity
3. **Backwards Compatible**: Old specs.c4 → New database seamlessly
4. **API-First**: All operations via RESTful API
5. **Database-Driven**: Single source of truth in database

---

## 🤝 Contributing

To extend specifications feature:

1. Update validation rules in `SpecificationValidator`
2. Add new spec types in `SpecificationType` enum
3. Update generation logic in `C4SpecificationService`
4. Add tests for new functionality
5. Update API documentation
