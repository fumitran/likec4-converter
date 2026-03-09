# Project Summary: LikeC4 Converter

## 🎯 Project Goal

Convert enterprise architecture data from PostgreSQL database into LikeC4 `.c4` format files for visualization and documentation.

## 📊 Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     LikeC4 Converter API                    │
│                      (Express.js + TypeORM)                  │
└─────────────────────────────────────────────────────────────┘
                              │
                              │ reads from
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    PostgreSQL Database                       │
│  ┌──────────────┐              ┌──────────────────┐        │
│  │   elements   │              │  relationships   │        │
│  │              │              │                  │        │
│  │ - id         │              │ - id             │        │
│  │ - code       │◄─────────────│ - source_id      │        │
│  │ - type       │              │ - target_id      │        │
│  │ - parent_id  │              │ - type           │        │
│  │ - ...        │              │ - deployment_path│        │
│  └──────────────┘              └──────────────────┘        │
└─────────────────────────────────────────────────────────────┘
                              │
                              │ generates
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                      Output C4 Files                         │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  Likec4Mono/s_{code}/                                │  │
│  │    ├── {code}.model.c4        (Element definitions) │  │
│  │    ├── {code}.logical.c4      (Logical view)        │  │
│  │    └── {code}.deployment.c4   (Deployment view)     │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

## 🗂️ File Structure

```
likec4-converter/
├── src/
│   ├── config/
│   │   └── database.ts              # TypeORM DataSource config
│   ├── entities/
│   │   ├── Element.ts               # Element entity model
│   │   └── Relationship.ts          # Relationship entity model
│   ├── services/
│   │   ├── C4ModelService.ts        # Generate .model.c4
│   │   ├── C4LogicalService.ts      # Generate .logical.c4
│   │   ├── C4DeploymentService.ts   # Generate .deployment.c4
│   │   └── C4ConverterService.ts    # Main orchestrator
│   ├── controllers/
│   │   └── ConverterController.ts   # API request handlers
│   ├── routes/
│   │   └── index.ts                 # API route definitions
│   ├── utils/
│   │   ├── fileWriter.ts            # File writing utilities
│   │   └── c4Formatter.ts           # C4 DSL formatting helpers
│   ├── types/
│   │   └── index.ts                 # TypeScript type definitions
│   └── index.ts                     # Application entry point
├── migrations/
│   └── 001_add_code_and_deployment_path.sql
├── docs/
│   ├── API_EXAMPLES.md              # API usage examples
│   └── DATABASE_SETUP.md            # Database setup guide
├── Likec4Mono/                      # Output directory
│   └── s_{code}/                    # System-specific folders
├── package.json
├── tsconfig.json
├── README.md
├── QUICKSTART.md
└── PROJECT_SUMMARY.md (this file)
```

## 🔑 Key Components

### 1. Database Entities

#### Element
- Represents systems, containers, databases, gateways
- Key fields: `id`, `code`, `name_display`, `type`, `parent_id`
- **New field:** `code` - System identifier (e.g., "bpm", "apigee")

#### Relationship
- Represents connections between elements
- Key fields: `source_id`, `target_id`, `type`, `description`
- **New field:** `deployment_path` - Array of gateway IDs for routing

### 2. C4 Generation Services

#### C4ModelService
- Generates `.model.c4` files
- Contains element definitions only
- No relationships

#### C4LogicalService
- Generates `.logical.c4` files
- Contains logical relationships (tagged `#relationship_kind_logical`)
- Generates System Context and Container views
- Excludes deployment relationships

#### C4DeploymentService
- Generates `.deployment.c4` files
- Contains deployment relationships (tagged `#relationship_kind_deployment`)
- Handles routing through gateways via `deployment_path`
- Generates UAT and PROD deployment views
- Excludes logical relationships

### 3. API Endpoints

```
GET  /api/health              # Health check
POST /api/convert/:systemCode # Convert system to C4 files
```

## 🔄 Conversion Flow

```
1. API Request
   └─> POST /api/convert/bpm

2. Validate System Exists
   └─> Query database for system with code='bpm'

3. Generate .model.c4
   ├─> Find system element
   ├─> Find all child containers
   └─> Format as C4 DSL

4. Generate .logical.c4
   ├─> Find all relationships from system's containers
   ├─> Generate logical relationships
   └─> Create logical views (System Context, Container)

5. Generate .deployment.c4
   ├─> Find all relationships with deployment_path
   ├─> Expand paths: A->B becomes A->G1->G2->B
   └─> Create deployment views (UAT, PROD)

6. Write Files
   └─> Likec4Mono/s_bpm/
       ├── bpm.model.c4
       ├── bpm.logical.c4
       └── bpm.deployment.c4

7. Return Success Response
```

## 📝 Key Design Decisions

### 1. One-Way Sync
- Database → C4 files only
- No reverse sync (C4 → Database)
- Database is source of truth

### 2. Deployment Routing
- `deployment_path` field stores intermediate gateways
- Example: `['gateway1', 'gateway2']` creates chain A→G1→G2→B
- Supports complex network topologies

### 3. Separation of Concerns
- Model: Element definitions only
- Logical: Business/application relationships
- Deployment: Infrastructure/network relationships

### 4. File Organization
- Each system gets own folder: `s_{code}/`
- Follows existing LikeC4Mono structure
- Easy to version control and review

## 🔧 Technologies Used

- **Runtime:** Node.js 18+
- **Framework:** Express.js
- **ORM:** TypeORM
- **Database:** PostgreSQL
- **Language:** TypeScript
- **Output Format:** LikeC4 DSL

## 📋 Database Schema Changes

### Required Migrations

```sql
-- 1. Add code field to elements
ALTER TABLE elements ADD COLUMN code VARCHAR(50);
CREATE INDEX idx_elements_code ON elements(code);

-- 2. Add deployment_path to relationships
ALTER TABLE relationships ADD COLUMN deployment_path TEXT[];
```

### Data Requirements

```sql
-- Systems must have code populated
UPDATE elements SET code = 'bpm' WHERE name_display = 'BPM';

-- Relationships can optionally have deployment_path
UPDATE relationships 
SET deployment_path = ARRAY['gateway_id']
WHERE source_id = 'src' AND target_id = 'tgt';
```

## 🎯 Use Cases

### Use Case 1: Generate System Documentation
```bash
curl -X POST http://localhost:3000/api/convert/bpm
```
→ Creates 3 C4 files with all BPM architecture

### Use Case 2: Update Architecture
```sql
-- Update database
UPDATE elements SET description = 'New desc' WHERE id = 'xxx';

-- Regenerate
curl -X POST http://localhost:3000/api/convert/bpm
```

### Use Case 3: Add Deployment Routing
```sql
-- Add gateway routing
UPDATE relationships 
SET deployment_path = ARRAY['f5_dmz', 'apigee_gw']
WHERE id = 'rel_id';

-- Regenerate
curl -X POST http://localhost:3000/api/convert/bpm
```

### Use Case 4: Batch Conversion
```bash
for sys in bpm apigee ecm fpt_ai mft; do
  curl -X POST http://localhost:3000/api/convert/$sys
done
```

## 📊 Output Examples

### .model.c4
```c4
model {
    s_bpm = system "BPM" {
        description "Business Process Management"
        
        c_ms021_bpmdn_origin = container "ms021-bpmdn-origin" {
            description "MS API - BPM DN - Xét duyệt tín dụng"
            technology "Java Spring Boot"
        }
    }
}
```

### .logical.c4
```c4
model {
    extend s_bpm {
        c_ms021_bpmdn_origin -[sync]-> s_fpt_ai.c_fpt_ai_read {
            #relationship_kind_logical
            title 'call OCR'
        }
    }
}

views {
    view of s_bpm {
        title 'BPM - System context'
        exclude * <-> * where tag = #relationship_kind_deployment
    }
}
```

### .deployment.c4
```c4
model {
    extend s_bpm {
        c_ms021_bpmdn_origin -[sync]-> f5_gateway {
            #relationship_kind_deployment
            title 'call OCR'
        }
        
        f5_gateway -[sync]-> s_fpt_ai.c_fpt_ai_read {
            #relationship_kind_deployment
            title 'call OCR'
        }
    }
}

views {
    deployment view UAT { ... }
    deployment view PROD { ... }
}
```

## ✅ Testing Checklist

- [ ] Database connection works
- [ ] Migration applied successfully
- [ ] System codes populated
- [ ] API health check returns success
- [ ] Convert single system succeeds
- [ ] Generated files exist
- [ ] .model.c4 contains elements
- [ ] .logical.c4 contains relationships
- [ ] .deployment.c4 contains routing
- [ ] Files are valid LikeC4 syntax

## 🚀 Deployment

### Development
```bash
npm run dev
```

### Production
```bash
npm run build
npm start
```

### Docker (Future Enhancement)
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY dist ./dist
CMD ["node", "dist/index.js"]
```

## 🔮 Future Enhancements

1. **View Customization**
   - Allow custom view definitions
   - Dynamic include/exclude filters

2. **Validation**
   - Validate generated C4 syntax
   - Pre-flight checks before generation

3. **Batch Operations**
   - Convert all systems at once
   - Scheduled auto-generation

4. **Webhooks**
   - Notify on completion
   - Integration with CI/CD

5. **UI Dashboard**
   - Web interface for conversions
   - Preview generated diagrams

6. **Incremental Updates**
   - Only regenerate changed systems
   - Track modification timestamps

## 📞 Support

For issues or questions:
1. Check [README.md](README.md) for documentation
2. Review [QUICKSTART.md](QUICKSTART.md) for setup
3. See [DATABASE_SETUP.md](docs/DATABASE_SETUP.md) for DB issues
4. Check [API_EXAMPLES.md](docs/API_EXAMPLES.md) for usage

## 📄 License

ISC
