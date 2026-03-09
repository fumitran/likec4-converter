# Relationship System Alias Change

**Date**: 2026-01-28  
**Status**: Implemented

## Overview

Thay đổi semantic trong entity `Relationship` từ lưu **system code** sang lưu **system alias**.

## Changes Made

### 1. Database Schema Change

**Migration**: `migrations/013_change_source_system_code_to_alias.sql`

- Thêm column `source_system_alias` (VARCHAR 255)
- Migrate data từ `source_system_code` (nếu có)
- Drop column `source_system_code` cũ
- Tạo index mới trên `source_system_alias`

### 2. Entity Change

**File**: `src/entities/Relationship.ts`

```typescript
// Before
@Column({ type: 'varchar', length: 50, nullable: false })
source_system_code?: string;

// After
@Column({ type: 'varchar', length: 255, nullable: true })
source_system_alias?: string;
```

**Changes**:
- Đổi tên: `source_system_code` → `source_system_alias`
- Đổi length: `50` → `255` (phù hợp với alias length)
- Đổi nullable: `false` → `true`

### 3. Service Changes

#### RelationshipService

**File**: `src/services/RelationshipService.ts`

```typescript
// Before
async getRelationshipsBySourceSystemCode(sourceSystemCode: string): Promise<Relationship[]>

// After
async getRelationshipsBySourceSystemAlias(sourceSystemAlias: string): Promise<Relationship[]>
```

#### C4DeploymentService

**File**: `src/services/C4DeploymentService.ts`

**Method**: `getDeploymentRelationships`

```typescript
// Before
private async getDeploymentRelationships(systemCode: string): Promise<Relationship[]> {
  return this.relationshipRepository.find({
    where: {
      source_system_code: systemCode,
      status: 'active',
    },
    ...
  });
}

// After
private async getDeploymentRelationships(systemAlias: string): Promise<Relationship[]> {
  return this.relationshipRepository.find({
    where: {
      source_system_alias: systemAlias,
      status: 'active',
    },
    ...
  });
}
```

**Method**: `generateDeploymentFile`

```typescript
// Before
const relationships = await this.getDeploymentRelationships(systemCode);

// After
const relationships = await this.getDeploymentRelationships(system.alias!);
```

### 4. Controller Changes

**File**: `src/controllers/RelationshipController.ts`

**Method**: `getAll`

```typescript
// Before
const { sourceAlias, targetAlias, type, status, sourceSystemCode } = req.query;
if (sourceSystemCode) {
  relationships = await this.relationshipService.getRelationshipsBySourceSystemCode(
    sourceSystemCode as string
  );
}

// After
const { sourceAlias, targetAlias, type, status, sourceSystemAlias } = req.query;
if (sourceSystemAlias) {
  relationships = await this.relationshipService.getRelationshipsBySourceSystemAlias(
    sourceSystemAlias as string
  );
}
```

### 5. Routes Documentation

**File**: `src/routes/index.ts`

Updated comment to reflect new query parameter:

```typescript
// Get all relationships (with optional filters: sourceAlias, targetAlias, type, status, sourceSystemAlias)
router.get('/relationships', relationshipController.getAll);
```

## Semantic Difference

### Before (System Code)

- Lưu **system code** (e.g., 'bpm', 'ecm', 'mft')
- Giá trị ngắn, không unique
- Dùng để group relationships theo system

### After (System Alias)

- Lưu **system alias** (e.g., 's_bpm', 's_ecm', 's_mft')
- Giá trị dài hơn, unique trong hệ thống
- Reference trực tiếp đến system element
- Tương đồng với cách dùng `source_alias`, `target_alias`

## API Changes

### Query Parameters

**Endpoint**: `GET /api/relationships`

**Before**:
```bash
GET /api/relationships?sourceSystemCode=bpm
```

**After**:
```bash
GET /api/relationships?sourceSystemAlias=s_bpm
```

## Migration Guide

### 1. Run Database Migration

```bash
psql -h localhost -U your_username -d your_database -f migrations/013_change_source_system_code_to_alias.sql
```

### 2. Update Application Code

Nếu có code bên ngoài sử dụng API:

```typescript
// Before
const response = await fetch('/api/relationships?sourceSystemCode=bpm');

// After
const response = await fetch('/api/relationships?sourceSystemAlias=s_bpm');
```

### 3. Update Data (if needed)

Nếu data hiện tại lưu system code ('bpm') và cần convert sang system alias ('s_bpm'):

```sql
-- Update relationships to use system alias
UPDATE relationships r
SET source_system_alias = 's_' || r.source_system_alias
WHERE source_system_alias IS NOT NULL 
  AND source_system_alias NOT LIKE 's_%';
```

## Benefits

1. **Consistency**: Tất cả các reference trong Relationship đều dùng alias
2. **Type Safety**: Alias có format rõ ràng, dễ validate
3. **Flexibility**: Alias length 255 thay vì code length 50
4. **Clarity**: Semantic rõ ràng hơn - alias thay vì code

## Notes

- Trường `target_system_alias` KHÔNG được thêm vào (theo yêu cầu)
- Field là nullable để tương thích với relationships không cần filter theo system
- Index được tạo để optimize query performance

## Related Files

- `src/entities/Relationship.ts`
- `src/services/RelationshipService.ts`
- `src/services/C4DeploymentService.ts`
- `src/controllers/RelationshipController.ts`
- `src/routes/index.ts`
- `migrations/013_change_source_system_code_to_alias.sql`
