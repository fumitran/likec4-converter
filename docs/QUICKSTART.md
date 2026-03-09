# Quick Start Guide

## 🚀 5-Minute Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

```bash
# Create .env file
cat > .env << EOF
PORT=3000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=your_username
DB_PASSWORD=your_password
DB_DATABASE=your_database

C4_OUTPUT_PATH=./Likec4Mono
EOF
```

### 3. Update Database Schema

```bash
# Run migration 001 - Add code and deployment_path fields
psql -h localhost -U your_username -d your_database \
  -f migrations/001_add_code_and_deployment_path.sql

# Run migration 002 - Create likec4_specifications table
psql -h localhost -U your_username -d your_database \
  -f migrations/002_create_specifications_table.sql
```

### 4. Populate System Codes

```sql
-- Connect to your database
psql -h localhost -U your_username -d your_database

-- Add codes to your systems
UPDATE elements SET code = 'bpm' WHERE name_display = 'BPM' AND type = 'system';
UPDATE elements SET code = 'apigee' WHERE name_display = 'Apigee' AND type = 'system';
-- Add more as needed...
```

### 5. Start Server

```bash
npm run dev
```

### 6. Test API

```bash
# Health check
curl http://localhost:3000/api/health

# Generate specs.c4 from database
curl -X POST http://localhost:3000/api/specifications/generate

# Convert a system
curl -X POST http://localhost:3000/api/convert/bpm

# Or convert with specs generation
curl -X POST http://localhost:3000/api/convert/bpm?generateSpecs=true
```

### 7. Check Output

```bash
ls -la Likec4Mono/s_bpm/
cat Likec4Mono/s_bpm/bpm.model.c4
```

## ✅ Success!

You should see files generated:
- ✅ `shared/specs.c4` - Specification definitions (if generateSpecs=true)
- ✅ `s_bpm/bpm.model.c4` - Element definitions
- ✅ `s_bpm/bpm.logical.c4` - Logical relationships & views
- ✅ `s_bpm/bpm.deployment.c4` - Deployment relationships & views

## 🔧 Troubleshooting

### Connection Error

**Problem:** Cannot connect to database

**Solution:**
```bash
# Test connection
psql -h localhost -U your_username -d your_database -c "SELECT 1;"

# Check .env file
cat .env
```

### System Not Found

**Problem:** "System with code 'xxx' not found"

**Solution:**
```sql
-- Check if system exists
SELECT id, code, name_display FROM elements WHERE type = 'system';

-- Add code if missing
UPDATE elements SET code = 'xxx' WHERE name_display = 'System Name';
```

### Empty Files

**Problem:** Generated .c4 files are empty or minimal

**Solution:**
```sql
-- Check if system has containers
SELECT COUNT(*) FROM elements 
WHERE parent_id = (SELECT id FROM elements WHERE code = 'bpm');

-- Check if relationships exist
SELECT COUNT(*) FROM relationships 
WHERE source_id IN (
  SELECT id FROM elements WHERE parent_id = (
    SELECT id FROM elements WHERE code = 'bpm'
  )
);
```

## 📚 Next Steps

- Read [README.md](README.md) for detailed documentation
- Check [DATABASE_SETUP.md](docs/DATABASE_SETUP.md) for database configuration
- See [API_EXAMPLES.md](docs/API_EXAMPLES.md) for more API usage examples

## 💡 Tips

1. **Start with one system:** Test with a single system before converting all
2. **Backup database:** Always backup before schema changes
3. **Check logs:** Server logs show detailed conversion progress
4. **Validate output:** Review generated .c4 files for accuracy

## 🎯 Common Use Cases

### Convert Single System
```bash
curl -X POST http://localhost:3000/api/convert/bpm
```

### Convert Multiple Systems with Specs
```bash
# Generate specs first
curl -X POST http://localhost:3000/api/specifications/generate

# Convert systems
for sys in bpm apigee ecm fpt_ai mft; do
  curl -X POST http://localhost:3000/api/convert/$sys
done
```

### Add Custom Element Type
```bash
curl -X POST http://localhost:3000/api/specifications \
  -H "Content-Type: application/json" \
  -d '{
    "specType": "element",
    "name": "cache",
    "style": {"color": "orange", "shape": "cylinder"}
  }'

# Regenerate specs.c4
curl -X POST http://localhost:3000/api/specifications/generate
```

### Add Deployment Routing
```sql
-- Example: BPM -> F5 Gateway -> Target
UPDATE relationships 
SET deployment_path = ARRAY['f5_gateway_id']
WHERE source_id = 'source_id' AND target_id = 'target_id';
```

### Update and Re-generate
```sql
-- Make changes to database
UPDATE elements SET description = 'New description' WHERE id = 'xxx';

-- Re-run converter with specs
curl -X POST http://localhost:3000/api/convert/bpm?generateSpecs=true
```
