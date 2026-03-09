# Specifications API Documentation

## Overview

The Specifications API allows you to manage LikeC4 specifications (element types, deployment nodes, relationships, and tags) stored in the database. This enables dynamic configuration of your C4 architecture diagrams.

## Table of Contents

1. [Specification Types](#specification-types)
2. [API Endpoints](#api-endpoints)
3. [Examples](#examples)
4. [Validation Rules](#validation-rules)

---

## Specification Types

### Element
Defines visual styles for element types (system, container, database, etc.)

**Properties:**
- `name`: Element type name
- `style`: Visual styling
  - `color`: Color name or hex code
  - `shape`: rectangle, cylinder, person, etc.
  - `icon`: Icon reference (e.g., "aws:elastic-load-balancing")

### DeploymentNode
Defines deployment infrastructure nodes (kubernetes, vm, etc.)

**Properties:**
- `name`: Node type name
- `style`: Visual styling (color, icon, multiple)
- `properties`: Additional properties
  - `notation`: Display notation
  - `technology`: Technology stack

### Relationship
Defines relationship types (sync, async, etc.)

**Properties:**
- `name`: Relationship type name
- `properties`: Optional custom properties

### Tag
Defines reusable tags for filtering and organization

**Properties:**
- `name`: Tag name (alphanumeric, hyphens, underscores only)

---

## API Endpoints

### 1. Get All Specifications

```http
GET /api/specifications
```

**Query Parameters:**
- `specType` (optional): Filter by type (element, deploymentNode, relationship, tag)
- `isActive` (optional): Filter by active status (true/false)

**Response:**
```json
{
  "success": true,
  "data": [...],
  "count": 21
}
```

**Example:**
```bash
# Get all specifications
curl http://localhost:3000/api/specifications

# Get only elements
curl http://localhost:3000/api/specifications?specType=element

# Get only active specs
curl http://localhost:3000/api/specifications?isActive=true
```

---

### 2. Get Specifications Grouped by Type

```http
GET /api/specifications/grouped
```

**Response:**
```json
{
  "success": true,
  "data": {
    "element": [...],
    "deploymentNode": [...],
    "relationship": [...],
    "tag": [...]
  }
}
```

**Example:**
```bash
curl http://localhost:3000/api/specifications/grouped
```

---

### 3. Get Specification by ID

```http
GET /api/specifications/:id
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "xxx-xxx-xxx",
    "specType": "element",
    "name": "system",
    "style": {
      "color": "red",
      "shape": "rectangle"
    },
    ...
  }
}
```

**Example:**
```bash
curl http://localhost:3000/api/specifications/abc-123-def
```

---

### 4. Create Specification

```http
POST /api/specifications
Content-Type: application/json
```

**Request Body:**
```json
{
  "specType": "element",
  "name": "queue",
  "description": "Message queue element",
  "style": {
    "color": "purple",
    "shape": "queue"
  },
  "displayOrder": 10
}
```

**Response:**
```json
{
  "success": true,
  "message": "Specification created successfully",
  "data": {...}
}
```

**Example:**
```bash
curl -X POST http://localhost:3000/api/specifications \
  -H "Content-Type: application/json" \
  -d '{
    "specType": "element",
    "name": "queue",
    "style": {
      "color": "purple",
      "shape": "queue"
    }
  }'
```

---

### 5. Update Specification

```http
PUT /api/specifications/:id
Content-Type: application/json
```

**Request Body:**
```json
{
  "description": "Updated description",
  "style": {
    "color": "blue"
  }
}
```

**Response:**
```json
{
  "success": true,
  "message": "Specification updated successfully",
  "data": {...}
}
```

**Example:**
```bash
curl -X PUT http://localhost:3000/api/specifications/abc-123-def \
  -H "Content-Type: application/json" \
  -d '{"style": {"color": "blue"}}'
```

---

### 6. Delete Specification

```http
DELETE /api/specifications/:id
```

**Query Parameters:**
- `hard` (optional): true for permanent delete, false for soft delete (default)

**Response:**
```json
{
  "success": true,
  "message": "Specification deactivated"
}
```

**Example:**
```bash
# Soft delete (set isActive = false)
curl -X DELETE http://localhost:3000/api/specifications/abc-123-def

# Hard delete (permanent)
curl -X DELETE http://localhost:3000/api/specifications/abc-123-def?hard=true
```

---

### 7. Bulk Create Specifications

```http
POST /api/specifications/bulk
Content-Type: application/json
```

**Request Body:**
```json
[
  {
    "specType": "element",
    "name": "queue",
    "style": {"color": "purple", "shape": "queue"}
  },
  {
    "specType": "element",
    "name": "cache",
    "style": {"color": "orange", "shape": "cylinder"}
  }
]
```

**Response:**
```json
{
  "success": true,
  "message": "Created 2 out of 2 specifications",
  "created": 2,
  "errors": []
}
```

**Example:**
```bash
curl -X POST http://localhost:3000/api/specifications/bulk \
  -H "Content-Type: application/json" \
  -d '[
    {"specType": "element", "name": "queue", "style": {"color": "purple"}},
    {"specType": "element", "name": "cache", "style": {"color": "orange"}}
  ]'
```

---

### 8. Generate specs.c4 File

```http
POST /api/specifications/generate
```

Generates `Likec4Mono/shared/specs.c4` file from database specifications.

**Response:**
```json
{
  "success": true,
  "message": "specs.c4 file generated successfully",
  "filePath": "Likec4Mono/shared/specs.c4"
}
```

**Example:**
```bash
curl -X POST http://localhost:3000/api/specifications/generate
```

---

### 9. Preview specs.c4 Content

```http
GET /api/specifications/preview
```

Preview specs.c4 content without writing to file.

**Response:**
```json
{
  "success": true,
  "content": "specification {\n    element system {\n..."
}
```

**Example:**
```bash
curl http://localhost:3000/api/specifications/preview
```

---

## Examples

### Create Element Type with Custom Style

```bash
curl -X POST http://localhost:3000/api/specifications \
  -H "Content-Type: application/json" \
  -d '{
    "specType": "element",
    "name": "microservice",
    "description": "Microservice container",
    "style": {
      "color": "#FF6B35",
      "shape": "rectangle",
      "icon": "tech:docker"
    },
    "displayOrder": 10
  }'
```

### Create DeploymentNode with Properties

```bash
curl -X POST http://localhost:3000/api/specifications \
  -H "Content-Type: application/json" \
  -d '{
    "specType": "deploymentNode",
    "name": "docker",
    "description": "Docker container runtime",
    "properties": {
      "notation": "Docker Container",
      "technology": "Docker"
    },
    "style": {
      "icon": "tech:docker",
      "multiple": true
    }
  }'
```

### Create Custom Relationship Type

```bash
curl -X POST http://localhost:3000/api/specifications \
  -H "Content-Type: application/json" \
  -d '{
    "specType": "relationship",
    "name": "grpc",
    "description": "gRPC communication"
  }'
```

### Create Tag

```bash
curl -X POST http://localhost:3000/api/specifications \
  -H "Content-Type: application/json" \
  -d '{
    "specType": "tag",
    "name": "microservices_architecture",
    "description": "Tag for microservices"
  }'
```

### Update Element Color

```bash
curl -X PUT http://localhost:3000/api/specifications/system-element-id \
  -H "Content-Type: application/json" \
  -d '{
    "style": {
      "color": "#FF0000"
    }
  }'
```

### Generate specs.c4 and Use in Conversion

```bash
# 1. Generate specs.c4
curl -X POST http://localhost:3000/api/specifications/generate

# 2. Convert system with updated specs
curl -X POST http://localhost:3000/api/convert/bpm?generateSpecs=true
```

---

## Validation Rules

### Element Validation

- **Color**: Must be valid color name or hex code (#RRGGBB)
  - Valid names: red, blue, green, amber, indigo, purple, pink, yellow, gray, slate, orange, cyan
- **Shape**: Must be one of:
  - rectangle, cylinder, person, queue, storage, browser, mobile
- **Icon**: Must follow pattern `prefix:name`
  - Valid prefixes: tech:, aws:, azure:, gcp:
  - Example: `tech:kubernetes`, `aws:s3`

### DeploymentNode Validation

- **Multiple**: Must be boolean (true/false)
- **Notation**: Must be string
- **Technology**: Must be string
- **Icon**: Same as element icon validation

### Relationship Validation

- **Name**: Can be any alphanumeric string with hyphens and underscores
- Common types: sync, async, http, grpc, kafka, mqtt

### Tag Validation

- **Name**: Alphanumeric, hyphens, and underscores only
- No spaces allowed
- Example: `relationship_kind_logical`, `tech_db_oracle`

### General Validation

- **Name**: Required, alphanumeric with hyphens and underscores
- **Unique**: (specType, name) must be unique
- **SpecType**: Must be one of: element, deploymentNode, relationship, tag

---

## Error Responses

### Validation Error (400)

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    "Invalid color: xyz. Must be a valid color name or hex code",
    "Name is required"
  ]
}
```

### Not Found (404)

```json
{
  "success": false,
  "message": "Specification with id 'xxx' not found"
}
```

### Duplicate (400)

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    "Specification with type 'element' and name 'system' already exists"
  ]
}
```

### Server Error (500)

```json
{
  "success": false,
  "message": "Failed to create specification",
  "error": "Database connection error"
}
```

---

## Best Practices

1. **Use displayOrder**: Set display_order for consistent ordering in generated specs.c4

2. **Descriptive names**: Use clear, descriptive names for specifications

3. **Standard colors**: Stick to standard color names for consistency

4. **Icon conventions**: Follow icon naming conventions (tech:, aws:, etc.)

5. **Tag naming**: Use snake_case for tag names

6. **Validation first**: Always validate specifications before bulk operations

7. **Preview before generate**: Use preview endpoint to verify specs.c4 content

8. **Soft delete**: Use soft delete (default) to maintain history

9. **Bulk operations**: Use bulk create for initial setup or migrations

10. **Version control**: Track generated specs.c4 in version control

---

## Integration with Converter

### Option 1: Generate specs.c4 with system conversion

```bash
curl -X POST http://localhost:3000/api/convert/bpm?generateSpecs=true
```

### Option 2: Generate specs.c4 separately

```bash
# Generate specs first
curl -X POST http://localhost:3000/api/specifications/generate

# Then convert systems
curl -X POST http://localhost:3000/api/convert/bpm
curl -X POST http://localhost:3000/api/convert/apigee
```

### Option 3: Scheduled generation

Set up a cron job or scheduled task to regenerate specs.c4 periodically:

```bash
# Daily at 2 AM
0 2 * * * curl -X POST http://localhost:3000/api/specifications/generate
```
