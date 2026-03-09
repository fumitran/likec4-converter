# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

### Changed
- **Major Refactoring: LikeC4 Naming Convention**
  - Renamed all specification-related classes with `LikeC4` prefix
  - API endpoints moved from `/api/specifications` to `/api/likec4-configs/specifications`
  - Entity: `Specification` → `LikeC4Specification`
  - Service: `SpecificationService` → `LikeC4SpecificationService`
  - Validator: `SpecificationValidator` → `LikeC4SpecificationValidator`
  - C4 Service: `C4SpecificationService` → `C4LikeC4SpecificationService`
  - Controller: `SpecificationController` → `LikeC4SpecificationController`
  - ⚠️ **Breaking Change**: API endpoints changed (see REFACTORING_SUMMARY.md)
  - ✅ Database table name unchanged: `likec4_specifications`

### Added
- **Specifications Management Feature**
  - RESTful API for managing LikeC4 specifications (elements, deploymentNodes, relationships, tags)
  - Database-driven specification configuration
  - Dynamic generation of `shared/specs.c4` from database
  - Validation logic for spec structure
  - CRUD operations via API endpoints
  - Bulk create/import functionality
  - Preview specs.c4 before generating

- **Database Schema**
  - `likec4_specifications` table for storing specification definitions
  - JSONB columns for flexible style and properties
  - Indexes for performance optimization
  - Migration script with seed data from existing specs.c4

- **API Endpoints**
  - `GET /api/specifications` - List all specifications
  - `GET /api/specifications/grouped` - Get grouped by type
  - `GET /api/specifications/:id` - Get by ID
  - `POST /api/specifications` - Create specification
  - `PUT /api/specifications/:id` - Update specification
  - `DELETE /api/specifications/:id` - Delete specification
  - `POST /api/specifications/bulk` - Bulk create
  - `POST /api/specifications/generate` - Generate specs.c4 file
  - `GET /api/specifications/preview` - Preview specs.c4 content

- **Converter Enhancement**
  - Optional `generateSpecs` parameter in convert API
  - `POST /api/convert/:systemCode?generateSpecs=true`

- **Documentation**
  - [SPECIFICATIONS_API.md](docs/SPECIFICATIONS_API.md) - Complete API documentation
  - [SPECIFICATIONS_FEATURE.md](docs/SPECIFICATIONS_FEATURE.md) - Technical overview
  - Updated README.md with specifications info
  - Updated QUICKSTART.md with new workflows

### Changed
- Table name: `specifications` → `likec4_specifications` (to avoid naming conflicts)
- Converter now supports optional specs.c4 generation
- Enhanced database setup documentation

## [1.0.0] - 2026-01-24

### Added
- Initial release of LikeC4 Converter
- Express.js API server with TypeScript
- TypeORM integration with PostgreSQL
- Database entities for Elements and Relationships
- C4 file generation services:
  - C4ModelService - Generate .model.c4 files
  - C4LogicalService - Generate .logical.c4 files
  - C4DeploymentService - Generate .deployment.c4 files
- Deployment path routing feature
- RESTful API endpoints:
  - `GET /api/health` - Health check
  - `POST /api/convert/:systemCode` - Convert system to C4 files
- Database migrations:
  - Migration 001: Add `code` field to elements table
  - Migration 001: Add `deployment_path` field to relationships table
- Comprehensive documentation:
  - README.md
  - QUICKSTART.md
  - PROJECT_SUMMARY.md
  - DATABASE_SETUP.md
  - API_EXAMPLES.md

### Features
- One-way synchronization from database to C4 files
- Support for logical and deployment relationships
- Deployment routing through intermediate gateways
- Automatic view generation (System Context, Container, Deployment)
- File writing with organized folder structure
- C4 DSL formatting utilities
- Error handling and validation

---

## Migration Guide

### From No Table to likec4_specifications

If you're upgrading from a version without specifications table:

```bash
# Run migration 002
psql -h localhost -U your_username -d your_database \
  -f migrations/002_create_specifications_table.sql
```

This will:
1. Create `likec4_specifications` table
2. Seed with data from existing specs.c4
3. Create all necessary indexes

### Using the New Specifications Feature

```bash
# 1. Verify specs in database
curl http://localhost:3000/api/specifications

# 2. Generate specs.c4 from database
curl -X POST http://localhost:3000/api/specifications/generate

# 3. Convert system with specs
curl -X POST http://localhost:3000/api/convert/bpm?generateSpecs=true
```

---

## Roadmap

### v1.1.0 (Planned)
- [ ] Specification versioning
- [ ] Import/Export specifications as JSON
- [ ] Spec templates
- [ ] Web UI for specification management

### v1.2.0 (Planned)
- [ ] Multi-tenancy support
- [ ] Spec inheritance/extends
- [ ] Scheduled spec generation
- [ ] Webhooks for notifications

### v2.0.0 (Future)
- [ ] Two-way synchronization (C4 → Database)
- [ ] Real-time collaboration
- [ ] Visual diagram editor
- [ ] Integration with CI/CD pipelines

---

## Contributors

- Initial development and architecture design
- Specifications feature implementation
- Documentation and examples

---

## License

ISC
