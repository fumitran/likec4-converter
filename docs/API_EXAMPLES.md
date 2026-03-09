# API Examples

## Test with cURL

### Health Check

```bash
curl http://localhost:3000/api/health
```

**Expected Response:**
```json
{
  "success": true,
  "message": "LikeC4 Converter API is running",
  "timestamp": "2026-01-24T10:00:00.000Z"
}
```

### Convert System - BPM

```bash
curl -X POST http://localhost:3000/api/convert/bpm
```

**Expected Response:**
```json
{
  "success": true,
  "message": "Successfully converted system 'bpm'",
  "data": {
    "systemCode": "bpm",
    "files": {
      "modelFile": "s_bpm/bpm.model.c4",
      "logicalFile": "s_bpm/bpm.logical.c4",
      "deploymentFile": "s_bpm/bpm.deployment.c4"
    }
  }
}
```

### Convert System - Apigee

```bash
curl -X POST http://localhost:3000/api/convert/apigee
```

### Error Handling

**System Not Found:**
```bash
curl -X POST http://localhost:3000/api/convert/nonexistent
```

**Response:**
```json
{
  "success": false,
  "message": "System with code 'nonexistent' not found"
}
```

## Test with Postman

### 1. Health Check
- **Method:** GET
- **URL:** `http://localhost:3000/api/health`

### 2. Convert System
- **Method:** POST
- **URL:** `http://localhost:3000/api/convert/{systemCode}`
- **Path Variable:** 
  - `systemCode`: bpm, apigee, ecm, etc.

### 3. Example Postman Collection

```json
{
  "info": {
    "name": "LikeC4 Converter API",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "Health Check",
      "request": {
        "method": "GET",
        "header": [],
        "url": {
          "raw": "http://localhost:3000/api/health",
          "protocol": "http",
          "host": ["localhost"],
          "port": "3000",
          "path": ["api", "health"]
        }
      }
    },
    {
      "name": "Convert BPM System",
      "request": {
        "method": "POST",
        "header": [],
        "url": {
          "raw": "http://localhost:3000/api/convert/bpm",
          "protocol": "http",
          "host": ["localhost"],
          "port": "3000",
          "path": ["api", "convert", "bpm"]
        }
      }
    }
  ]
}
```

## Test with HTTPie

```bash
# Install HTTPie
pip install httpie

# Health check
http GET localhost:3000/api/health

# Convert system
http POST localhost:3000/api/convert/bpm
```

## Test with JavaScript/Fetch

```javascript
// Health check
fetch('http://localhost:3000/api/health')
  .then(res => res.json())
  .then(data => console.log(data));

// Convert system
fetch('http://localhost:3000/api/convert/bpm', {
  method: 'POST'
})
  .then(res => res.json())
  .then(data => console.log(data));
```

## Test with Node.js/Axios

```javascript
const axios = require('axios');

// Health check
axios.get('http://localhost:3000/api/health')
  .then(response => console.log(response.data))
  .catch(error => console.error(error));

// Convert system
axios.post('http://localhost:3000/api/convert/bpm')
  .then(response => console.log(response.data))
  .catch(error => console.error(error));
```

## Batch Conversion Script

```bash
#!/bin/bash
# convert_all_systems.sh

SYSTEMS=("bpm" "apigee" "ecm" "fpt_ai" "mft")

for system in "${SYSTEMS[@]}"
do
  echo "Converting $system..."
  curl -X POST http://localhost:3000/api/convert/$system
  echo ""
  echo "---"
done
```

Make it executable and run:
```bash
chmod +x convert_all_systems.sh
./convert_all_systems.sh
```
