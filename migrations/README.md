# Database Migrations

## Convert View Paths to Aliases (2026-01-28)

### Overview
This migration converts the storage format of `includeElements` and `includeDeploymentNodes` in the `views` table from full paths to aliases only.

### Changes

**Before:**
```json
{
  "includeElements": ["bpm.api_gateway", "bpm.db_user"],
  "includeDeploymentNodes": ["prod/prod_mb/vm1", "uat/uat_mb/vm2"]
}
```

**After:**
```json
{
  "includeElements": ["api_gateway", "db_user"],
  "includeDeploymentNodes": ["vm1", "vm2"]
}
```

### Benefits
- Cleaner database storage (only references, not full paths)
- Full paths are resolved at runtime when rendering files
- Changes to parent structures don't require view updates
- Easier to maintain and understand

### How to Run

1. **Backup your database first:**
   ```bash
   pg_dump -h localhost -U your_user -d your_database > backup_before_migration.sql
   ```

2. **Run the migration:**
   ```bash
   psql -h localhost -U your_user -d your_database -f convert_view_paths_to_aliases.sql
   ```

3. **Verify the results:**
   - Check the output from the migration script
   - Query a few views to ensure data looks correct:
   ```sql
   SELECT id, view_type, include_elements, include_deployment_nodes 
   FROM views 
   LIMIT 5;
   ```

### Rollback (if needed)

If something goes wrong, you can rollback using the backup table:

```sql
BEGIN;
TRUNCATE views;
INSERT INTO views SELECT * FROM views_backup_20260128;
COMMIT;
DROP TABLE views_backup_20260128;
```

Or restore from your pg_dump backup:
```bash
psql -h localhost -U your_user -d your_database < backup_before_migration.sql
```

### Testing After Migration

1. **Create a new logical view:**
   ```bash
   POST /api/views/logical
   {
     "systemAlias": "bpm",
     "viewName": "test_view",
     "title": "Test View"
   }
   ```

2. **Add elements:**
   ```bash
   POST /api/views/{viewId}/elements
   {
     "elementAliases": ["api_gateway", "db_user"]
   }
   ```

3. **Generate logical view file and verify:**
   - Elements should render as `bpm.api_gateway`, `bpm.db_user`
   - Check the `.logical_view.c4` file

4. **Create a deployment view:**
   ```bash
   POST /api/views/deployment
   {
     "systemAlias": "bpm",
     "viewName": "test_deployment",
     "title": "Test Deployment"
   }
   ```

5. **Add deployment nodes:**
   ```bash
   POST /api/views/{viewId}/deployment-nodes
   {
     "deploymentNodeAliases": ["vm1", "vm2"]
   }
   ```

6. **Generate deployment view file and verify:**
   - Nodes should render with dot notation: `prod.prod_mb.vm1`
   - Check the `.deployment_view.c4` file

### Notes

- The migration script creates a backup table automatically
- Functions are created to extract aliases from paths
- The script is idempotent (safe to run multiple times)
- Verification queries are included in the script

### Support

If you encounter any issues:
1. Check the backup table exists: `SELECT * FROM views_backup_20260128 LIMIT 1;`
2. Check the conversion functions work: `SELECT extract_element_alias('bpm.api_gateway');`
3. Review the migration output for any errors
4. Rollback if needed using the instructions above
