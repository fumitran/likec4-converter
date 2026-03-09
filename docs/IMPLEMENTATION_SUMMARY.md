# LikeC4 View Configuration Feature - Implementation Summary

## Tổng quan
Đã triển khai tính năng cấu hình view trong database để tạo ra các file `.logical_view.c4` và `.deployment_view.c4` một cách linh hoạt thay vì hardcode.

## 📁 Các file đã tạo mới

### 1. Entity
- **`src/entities/LikeC4View.ts`**
  - Table: `views`
  - Hỗ trợ 2 loại view: `logical` và `deployment`
  - Fields cho Logical View: `rootElementAlias`, `includeElements`, `autoLayout`
  - Fields cho Deployment View: `rootDeploymentNodeAlias`, `includeDeploymentNodes`
  - Unique constraint: `(systemCode, viewType, viewName)`

### 2. Migration
- **`migrations/012_create_likec4_views_table.sql`**
  - Tạo table `views` với đầy đủ constraints và indexes
  - Migrate dữ liệu mẫu từ hardcoded views (BPM system)
  - Sample data: 2 deployment views (UAT, PROD) và 2 logical views (SystemContext, ContainerView)

### 3. Service
- **`src/services/LikeC4ViewService.ts`**
  - CRUD operations: `getAllViews`, `getActiveViews`, `getViewsBySystemCode`
  - `getViewsBySystemAndType` - lọc theo system và type
  - `createView`, `bulkCreateViews` - tạo single/bulk
  - `updateView`, `deleteView` - cập nhật/xóa
  - `getGroupedViews` - group by system và type
  - `validateView` - validation logic

### 4. Controller
- **`src/controllers/LikeC4ViewController.ts`**
  - RESTful API endpoints
  - Error handling với HTTP status codes phù hợp
  - Validation trước khi create/update

## 📝 Các file đã cập nhật

### 1. Routes
- **`src/routes/index.ts`**
  - Thêm prefix `/api/views`
  - 8 endpoints mới (GET, POST, PUT, DELETE)

### 2. Services - Đọc views từ DB
- **`src/services/C4LogicalService.ts`**
  - Thêm parameter `viewRepository` (optional)
  - Method `generateLogicalViewFile()` đọc views từ DB
  - Method `generateViewFromConfig()` - render view từ config
  - Fallback message nếu không có config trong DB

- **`src/services/C4DeploymentService.ts`**
  - Thêm parameter `viewRepository` (optional)
  - Method `generateDeploymentViewFile()` đọc views từ DB
  - Method `generateDeploymentViewFromConfig()` - render view từ config
  - Fallback message nếu không có config trong DB

### 3. Services - Dependency Injection
- **`src/services/C4ConverterService.ts`**
  - Inject `viewRepository` vào `C4LogicalService` và `C4DeploymentService`

- **`src/controllers/ElementController.ts`**
  - Inject `viewRepository` vào `C4LogicalService` và `C4DeploymentService`

## 🔌 API Endpoints

Tất cả endpoints có prefix: `/api/views`

### GET Endpoints
```
GET /api/views                        # Get all views (filters: systemCode, viewType, isActive)
GET /api/views/grouped                # Get grouped by system and type
GET /api/views/system/:systemCode     # Get by system code (filter: viewType)
GET /api/views/:id                    # Get by ID
```

### POST Endpoints
```
POST /api/views                       # Create new view
POST /api/views/bulk                  # Bulk create views
```

### PUT Endpoints
```
PUT /api/views/:id                    # Update view
```

### DELETE Endpoints
```
DELETE /api/views/:id                 # Delete view
```

## 📊 Database Schema

```sql
CREATE TABLE views (
    id VARCHAR(255) PRIMARY KEY,
    system_code VARCHAR(50) NOT NULL,
    view_type VARCHAR(20) NOT NULL,  -- 'logical' | 'deployment'
    view_name VARCHAR(100) NOT NULL,
    title VARCHAR(255) NOT NULL,
    
    -- For Logical View
    root_element_alias VARCHAR(255),
    include_elements TEXT[],
    
    -- For Deployment View
    root_deployment_node_alias VARCHAR(255),
    include_deployment_nodes TEXT[],
    
    -- Common
    auto_layout VARCHAR(50),
    is_active BOOLEAN DEFAULT true,
    display_order INT,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    updated_by VARCHAR(255),
    
    CONSTRAINT uq_view_config UNIQUE (system_code, view_type, view_name)
);
```

## 🎯 Ví dụ sử dụng

### Deployment View
```json
{
  "systemCode": "bpm",
  "viewType": "deployment",
  "viewName": "UAT",
  "title": "BPM - Deployment architect view - UAT",
  "rootDeploymentNodeAlias": "UAT",
  "includeDeploymentNodes": [
    "UAT.MB",
    "UAT.MB.DMZ_DEV",
    "UAT.MB.INTERNAL_DEV",
    "UAT.MB.INTERNAL_DEV.k8s"
  ],
  "isActive": true,
  "displayOrder": 1
}
```

### Logical View
```json
{
  "systemCode": "bpm",
  "viewType": "logical",
  "viewName": "SystemContext",
  "title": "BPM - System context",
  "rootElementAlias": "s_bpm",
  "includeElements": ["s_bpm", "s_mft"],
  "autoLayout": "BottomTop",
  "isActive": true,
  "displayOrder": 1
}
```

## ✅ Các tính năng đã hoàn thiện

1. ✅ Entity `LikeC4View` với đầy đủ fields
2. ✅ Migration file với sample data
3. ✅ Service với CRUD operations đầy đủ
4. ✅ Controller với RESTful API
5. ✅ Routes với prefix `/api/views`
6. ✅ C4LogicalService đọc views từ DB
7. ✅ C4DeploymentService đọc views từ DB
8. ✅ Dependency injection ở các services

## 🔄 Flow hoạt động

1. **Cấu hình view**: Dùng API `/api/views` để tạo/cập nhật cấu hình view trong DB
2. **Generate file**: Khi gọi API generate files (ví dụ `/api/element-system/:systemCode/write-files`)
3. **Đọc config**: Services (`C4LogicalService`, `C4DeploymentService`) đọc config từ DB
4. **Render DSL**: Generate nội dung DSL dựa trên config
5. **Write file**: Ghi ra file `.logical_view.c4` hoặc `.deployment_view.c4`

## 🎨 Lợi ích

- ✅ **Linh hoạt**: Cấu hình views qua DB không cần sửa code
- ✅ **Tái sử dụng**: Pattern giống với `likec4_specifications`
- ✅ **Mở rộng**: Dễ dàng thêm views mới cho systems khác
- ✅ **Backward compatible**: Có fallback message nếu không có config
- ✅ **RESTful API**: API chuẩn, dễ sử dụng và tích hợp

## 📌 Lưu ý

- Migration file cần được chạy để tạo table và migrate sample data
- Nếu không có config trong DB, file sẽ generate với comment hướng dẫn user cấu hình
- ViewRepository là optional parameter nên không breaking change với code hiện tại
