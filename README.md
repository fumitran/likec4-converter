# LikeC4 Converter

Convert PostgreSQL database architecture data to LikeC4 `.c4` files.

## 📋 Overview

This project converts enterprise architecture data stored in PostgreSQL database into LikeC4 format files:
- `.model.c4` - Element definitions (systems, containers, databases)
- `.logical.c4` - Logical relationships and views
- `.deployment.c4` - Deployment relationships with routing and deployment views

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ 
- PostgreSQL database
- TypeScript

### Installation

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env

# Edit .env with your database credentials
```

### Environment Variables

Create a `.env` file with the following:

```env
PORT=3000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=your_username
DB_PASSWORD=your_password
DB_DATABASE=your_database

C4_OUTPUT_PATH=./Likec4Mono
```

### Database Schema Updates Required

Before using the converter, update your database schema:

#### 1. Run Migration 001 - Add fields to existing tables:

```bash
psql -h localhost -U your_username -d your_database \
  -f migrations/001_add_code_and_deployment_path.sql
```

This adds:
- `code` field to `elements` table
- `deployment_path` field to `relationships` table

#### 2. Run Migration 002 - Create likec4_specifications table:

```bash
psql -h localhost -U your_username -d your_database \
  -f migrations/002_create_specifications_table.sql
```

This creates:
- `likec4_specifications` table for managing LikeC4 specs
- Seeds data from existing `shared/specs.c4`

#### 3. Run Migration 004 - Create deployment_nodes table:

```bash
psql -h localhost -U your_username -d your_database \
  -f migrations/004_create_deployment_nodes_table.sql
```

This creates:
- `deployment_nodes` table for deployment infrastructure
- Auto-generates `alias_path` via triggers
- Seeds example deployment structure
- Enables automatic generation of `common.deployment.c4`

See [Deployment Nodes Feature Documentation](./docs/DEPLOYMENT_NODES_FEATURE.md) for details.

#### 4. Populate system codes:

```sql
UPDATE elements SET code = 'bpm' WHERE name_display = 'BPM' AND type = 'system';
UPDATE elements SET code = 'apigee' WHERE name_display = 'Apigee' AND type = 'system';
-- Add more systems...
```

## 🎯 Usage

### Start Development Server

```bash
npm run dev
```

### Start Production Server

```bash
npm run build
npm start
```

## 📡 API Endpoints

### Health Check

```bash
GET /api/health
```

**Response:**
```json
{
  "success": true,
  "message": "LikeC4 Converter API is running",
  "timestamp": "2026-01-24T10:00:00.000Z"
}
```

### Convert System

```bash
POST /api/convert/:systemCode?generateSpecs=true
```

**Query Parameters:**
- `generateSpecs` (optional): Generate shared/specs.c4 from database (true/false)

**Example:**
```bash
# Convert system only
curl -X POST http://localhost:3000/api/convert/bpm

# Convert system and generate specs.c4
curl -X POST http://localhost:3000/api/convert/bpm?generateSpecs=true
```

**Response:**
```json
{
  "success": true,
  "message": "Successfully converted system 'bpm'",
  "data": {
    "systemCode": "bpm",
    "files": {
      "modelFile": "s_bpm/bpm.model.c4",
      "logicalFile": "s_bpm/bpm.logical.c4",
      "deploymentFile": "s_bpm/bpm.deployment.c4",
      "specsFile": "shared/specs.c4"
    }
  }
}
```

### Specifications Management

For managing LikeC4 specifications (element types, deployment nodes, relationships, tags):

```bash
# Get all specifications
GET /api/specifications

# Get specifications grouped by type
GET /api/specifications/grouped

# Get specification by ID
GET /api/specifications/:id

# Create specification
POST /api/specifications

# Update specification
PUT /api/specifications/:id

# Delete specification
DELETE /api/specifications/:id

# Bulk create
POST /api/specifications/bulk

# Generate specs.c4 file
POST /api/specifications/generate

# Preview specs.c4 content
GET /api/specifications/preview
```

**See [SPECIFICATIONS_API.md](docs/SPECIFICATIONS_API.md) for detailed documentation.**

### Deployment Nodes Management

For managing deployment infrastructure (environments, zones, VMs, kubernetes):

```bash
# Test DSL content for common.deployment.c4 (without writing file)
POST /api/deployment/common/test-dsl

# Generate common.deployment.c4 file from database
POST /api/deployment/common/generate

# Get all deployment nodes as hierarchical tree
GET /api/deployment/nodes

# Search deployment nodes by path pattern
GET /api/deployment/nodes/search?path=UAT/MB

# Get deployment node by alias
GET /api/deployment/nodes/:alias

# Create deployment node
POST /api/deployment/nodes

# Update deployment node
PUT /api/deployment/nodes/:alias

# Delete deployment node
DELETE /api/deployment/nodes/:alias
```

**Example: Test DSL Content**

```bash
curl -X POST http://localhost:3000/api/deployment/common/test-dsl
```

**Response:**
```json
{
  "success": true,
  "message": "Preview generated successfully",
  "content": "deployment {\n    environment UAT {\n        ...\n    }\n}",
  "stats": {
    "lines": 125,
    "characters": 3456
  }
}
```

**Example: Generate File**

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

**See Documentation:**
- [Deployment Nodes Feature](./docs/DEPLOYMENT_NODES_FEATURE.md)
- [API Reference](./docs/DEPLOYMENT_API_REFERENCE.md)

## 📁 Output Structure

Generated files will be created in:

```
Likec4Mono/
└── s_{systemCode}/
    ├── {systemCode}.model.c4
    ├── {systemCode}.logical.c4
    └── {systemCode}.deployment.c4
```

Example:
```
Likec4Mono/
└── s_bpm/
    ├── bpm.model.c4        # Element definitions
    ├── bpm.logical.c4      # Logical relationships & views
    └── bpm.deployment.c4   # Deployment relationships & views
```

## 🗄️ Database Schema

### Elements Table

Key fields:
- `id` - Primary key
- `code` - **NEW**: System/container code (e.g., "bpm", "apigee")
- `name_display` - Display name
- `type` - Element type (system, container, database, etc.)
- `parent_id` - Parent element (for containers)
- `description` - Element description
- `technology` - Technology stack
- `tags` - Array of tags

### Relationships Table

Key fields:
- `id` - Primary key
- `source_id` - Source element ID
- `target_id` - Target element ID
- `type` - Relationship type (sync, async, etc.)
- `description` - Relationship description
- `deployment_path` - **NEW**: Array of intermediate gateway/proxy element IDs
- `tags` - Array of tags
- `status` - Relationship status (active, inactive)

## 🔄 Deployment Path Example

When a relationship has a `deployment_path`, it creates a chain of deployment relationships:

**Database:**
```
Relationship: A -> B
deployment_path: ['gateway1', 'gateway2']
```

**Generated .deployment.c4:**
```c4
A -> gateway1
gateway1 -> gateway2
gateway2 -> B
```

## 🛠️ Development

### Project Structure

```
src/
├── config/
│   └── database.ts          # TypeORM configuration
├── entities/
│   ├── Element.ts           # Element entity
│   └── Relationship.ts      # Relationship entity
├── services/
│   ├── C4ModelService.ts    # Generate .model.c4
│   ├── C4LogicalService.ts  # Generate .logical.c4
│   ├── C4DeploymentService.ts # Generate .deployment.c4
│   └── C4ConverterService.ts  # Main orchestrator
├── controllers/
│   └── ConverterController.ts # API controller
├── routes/
│   └── index.ts             # API routes
├── utils/
│   ├── fileWriter.ts        # File writing utilities
│   └── c4Formatter.ts       # C4 DSL formatting
├── types/
│   └── index.ts             # TypeScript types
└── index.ts                 # Application entry point
```

### Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm start` - Start production server

## 📝 Example Workflow

1. **Setup database connection**
   ```bash
   # Edit .env with your database credentials
   vim .env
   ```

2. **Update database schema**
   ```sql
   -- Add code field to elements
   ALTER TABLE elements ADD COLUMN code VARCHAR(50);
   
   -- Add deployment_path to relationships
   ALTER TABLE relationships ADD COLUMN deployment_path TEXT[];
   ```

3. **Populate system codes**
   ```sql
   UPDATE elements SET code = 'bpm' WHERE name_display = 'BPM';
   UPDATE elements SET code = 'apigee' WHERE name_display = 'Apigee';
   ```

4. **Start the converter**
   ```bash
   npm run dev
   ```

5. **Convert a system**
   ```bash
   curl -X POST http://localhost:3000/api/convert/bpm
   ```

6. **Check generated files**
   ```bash
   ls -la Likec4Mono/s_bpm/
   ```

## 🤝 Contributing

Feel free to submit issues and enhancement requests!

## 📄 License

ISC
