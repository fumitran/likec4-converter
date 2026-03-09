# Views System Alias Migration

**Date:** 2026-01-28  
**Migration:** 014_change_views_system_code_to_alias.sql

## Overview

Changed the `views` table to use `system_alias` instead of `system_code` for consistency with the rest of the system architecture.

## Changes Made

### 1. Database Schema (Entity)

**File:** `src/entities/LikeC4View.ts`

- Changed field name: `systemCode` → `systemAlias`
- Changed column name: `system_code` → `system_alias`
- Updated unique constraint: `['systemCode', 'viewType', 'viewName']` → `['systemAlias', 'viewType', 'viewName']`
- Updated index: `@Index(['systemCode'])` → `@Index(['systemAlias'])`

### 2. Service Layer

**File:** `src/services/LikeC4ViewService.ts`

**Simplified (No longer need Element repository):**
- Removed `ElementRepository` dependency from constructor
- Removed system lookup logic from all methods

**Updated Methods:**
- `getAllViews()`: Order by `systemAlias` instead of `systemCode`
- `getActiveViews()`: Order by `systemAlias` instead of `systemCode`
- `getViewsBySystemAlias()`: Simplified - directly query by `systemAlias`
- `getViewsBySystemAndType()`: Simplified - directly query by `systemAlias`
- `getViewByName()`: Parameter changed to `systemAlias`
- `createView()`: Validate `systemAlias` instead of `systemCode`
- `updateView()`: Check conflict using `systemAlias`
- `getGroupedViews()`: Group by `systemAlias` instead of `systemCode`
- `validateView()`: Validate `systemAlias` instead of `systemCode`

### 3. Controller Layer

**File:** `src/controllers/LikeC4ViewController.ts`

**Updated:**
- Removed `ElementRepository` dependency
- All methods now work directly with `systemAlias`

### 4. View Generation Services

**Files:**
- `src/services/C4DeploymentService.ts`
- `src/services/C4LogicalService.ts`

**Updated:**
- `generateDeploymentViewFile()`: Query views by `system.alias` instead of `system.code`
- `generateLogicalViewFile()`: Query views by `system.alias` instead of `system.code`

### 5. API Endpoints

**File:** `src/routes/index.ts`

No changes needed - already using `systemAlias` in URL parameters.

## Migration Steps

### Apply Migration

```bash
psql -U your_user -d likec4_converter -f migrations/014_change_views_system_code_to_alias.sql
```

### Migration Details

The migration script:
1. Drops existing unique constraint on `(system_code, view_type, view_name)`
2. Drops existing index on `system_code`
3. Renames column `system_code` to `system_alias`
4. Recreates unique constraint on `(system_alias, view_type, view_name)`
5. Recreates index on `system_alias`
6. Adds column comment

## API Changes

### Request Body Changes

**Before:**
```json
{
  "systemCode": "bpm",
  "viewType": "logical",
  "viewName": "overview"
}
```

**After:**
```json
{
  "systemAlias": "s_bpm",
  "viewType": "logical",
  "viewName": "overview"
}
```

### Query Parameters

**Before:**
```
GET /api/views?systemCode=bpm
```

**After:**
```
GET /api/views?systemAlias=s_bpm
```

### URL Parameters

Already using `systemAlias`:
```
GET /api/views/system/:systemAlias
```

## Benefits

1. **Consistency:** All entities now use `alias` for cross-references
2. **Simplicity:** No need to lookup system to convert code to alias
3. **Performance:** Direct queries without joins
4. **Flexibility:** Can change system code without affecting views

## Breaking Changes

⚠️ **Important:** This is a breaking change for API consumers.

**Action Required:**
1. Update all API requests to use `systemAlias` instead of `systemCode`
2. Update any stored data/configs that reference system codes
3. Re-populate views table with correct system aliases if needed

## Rollback

To rollback this change:

```sql
-- Rollback: Revert system_alias back to system_code
ALTER TABLE views DROP CONSTRAINT IF EXISTS "UQ_system_alias_view_type_view_name";
DROP INDEX IF EXISTS "IDX_views_system_alias";

ALTER TABLE views RENAME COLUMN system_alias TO system_code;

ALTER TABLE views ADD CONSTRAINT "UQ_system_code_view_type_view_name" 
    UNIQUE (system_code, view_type, view_name);

CREATE INDEX "IDX_views_system_code" ON views (system_code);
```

## Testing

After migration, test:

1. Create new view with `systemAlias`
2. Query views by `systemAlias`
3. Update view
4. Generate logical and deployment views
5. Verify unique constraints work

## Related Documentation

- [Relationship System Alias Change](./RELATIONSHIP_SYSTEM_ALIAS_CHANGE.md)
- [Alias Improvement](./ALIAS_IMPROVEMENT.md)
- [API Examples](./API_EXAMPLES.md)
