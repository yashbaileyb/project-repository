# Docker Build & Monitoring Setup Guide

## Overview

Your Docker image now includes:
- ✅ React frontend (built with Nginx)
- ✅ Express.js backend API with DynamoDB integration
- ✅ Prometheus metrics collection
- ✅ Health checks
- ✅ Security best practices

## File Structure

```
AppCode/
├── Dockerfile                 # Multi-stage build with monitoring
├── nginx.conf                 # Nginx configuration
├── default.conf               # Nginx virtual host config
├── server.js                  # Express backend with Prometheus
├── package.json               # Dependencies (frontend + backend)
├── .env.example               # Environment variables template
├── public/                    # Static files
├── src/                       # React frontend code
│   └── App.js                # Updated with API integration
└── build/                     # React production build (generated)
```

## Building the Docker Image

### Prerequisites
- Docker installed
- AWS credentials configured (for local testing)
- Node.js 18+ (for local development)

### Build Command

```bash
cd AppCode

# Standard build
docker build -t todo-app:latest .

# With build args for versioning
docker build \
  --build-arg VERSION=1.0.0 \
  -t todo-app:1.0.0 \
  .

# Build for specific registry
docker build -t your-registry.azurecr.io/todo-app:latest .
```

### Image Size Optimization

The multi-stage build keeps the final image lean:
- Stage 1 (builder): Builds React app (installs all dependencies)
- Stage 2 (backend-builder): Prepares backend with production dependencies
- Final stage: Only copies built artifacts (minimal size)

Expected image size: ~500MB

## Running Locally with Docker

### 1. Setup Environment

```bash
# Copy example env file
cp .env.example .env

# Edit .env with your AWS credentials
nano .env
```

Content of `.env`:
```
PORT=5000
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
DYNAMODB_TABLE=todos-table-prod
REACT_APP_API_URL=http://localhost:5000/api
```

### 2. Build Image

```bash
docker build -t todo-app:dev .
```

### 3. Run Container

```bash
# Basic run
docker run -p 80:80 -p 5000:5000 -p 9090:9090 \
  --env-file .env \
  todo-app:dev

# Run with volume mounts for development
docker run -p 80:80 -p 5000:5000 -p 9090:9090 \
  --env-file .env \
  -v $(pwd)/AppCode/src:/app/src \
  todo-app:dev
```

### 4. Access Services

- **Frontend**: http://localhost
- **Backend API**: http://localhost:5000/api
- **Metrics**: http://localhost:5000/metrics
- **Health Check**: http://localhost:5000/health

## Container Networking

Ports exposed:
- **80**: Nginx frontend (HTTP)
- **5000**: Express backend API
- **9090**: Prometheus metrics endpoint

## Docker Compose (Optional)

Create `docker-compose.yml`:

```yaml
version: '3.8'

services:
  todo-app:
    build: ./AppCode
    ports:
      - "80:80"
      - "5000:5000"
      - "9090:9090"
    env_file: .env
    environment:
      AWS_REGION: us-east-1
      DYNAMODB_TABLE: todos-table-prod
    healthcheck:
      test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://localhost/health"]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 10s
    networks:
      - todo-network
    restart: unless-stopped

networks:
  todo-network:
    driver: bridge
```

Run with Docker Compose:
```bash
docker-compose up -d
```

## Application Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Docker Container                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    Nginx (Port 80)                       │   │
│  │  - Frontend: /                                           │   │
│  │  - API Proxy: /api/*  → http://127.0.0.1:5000           │   │
│  │  - Metrics: /metrics  → http://127.0.0.1:5000/metrics   │   │
│  └────────────────────┬────────────────────────────────────┘   │
│                       │                                         │
│  ┌────────────────────▼────────────────────────────────────┐   │
│  │         Express.js Server (Port 5000)                   │   │
│  │  - API Routes: /api/todos                               │   │
│  │  - Prometheus: /metrics (port 5000)                     │   │
│  │  - Health: /health                                      │   │
│  │  - DynamoDB Integration                                 │   │
│  └────────────────────┬────────────────────────────────────┘   │
│                       │                                         │
│  ┌────────────────────▼────────────────────────────────────┐   │
│  │            AWS DynamoDB (External)                      │   │
│  │  - todos-table-prod                                     │   │
│  │  - Persistent Storage                                   │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
        │                               ▲
        │ Port 80: Frontend            │
        │ Port 5000: API               │ Metrics
        │ Port 9090: Metrics           │
        ▼                               │
    Browser/Client    Prometheus/Grafana
```

## Metrics Collection

The application exposes metrics on:
- **Endpoint**: `http://localhost:5000/metrics`
- **Format**: Prometheus text format
- **Port**: 5000 (not 9090 in the container)

### Available Metrics

```promql
# Request metrics
http_requests_total{method,route,status_code}
http_request_duration_seconds{method,route,status_code}

# DynamoDB metrics
dynamodb_operations_total{operation,status}
dynamodb_operation_duration_seconds{operation}

# System metrics
process_cpu_seconds_total
process_resident_memory_bytes
nodejs_heap_size_bytes
nodejs_heap_size_limit_bytes

# Connection metrics
active_connections
```

## Security Features

✅ **Non-root user**: Container runs as `todouser` (UID 1000)
✅ **Security headers**: HSTS, CSP, X-Frame-Options, etc.
✅ **Rate limiting**: API endpoints rate-limited by Nginx
✅ **CORS enabled**: Cross-Origin Resource Sharing configured
✅ **Health checks**: Liveness and readiness probes
✅ **Input validation**: Request body validation
✅ **Error handling**: Secure error messages

## Performance Optimization

- ✅ **Gzip compression**: Enabled for text content
- ✅ **Caching headers**: Static assets cached for 1 year
- ✅ **Connection pooling**: DynamoDB client pooling
- ✅ **Worker processes**: Nginx auto-detects CPU cores
- ✅ **Buffer optimization**: Nginx buffer settings tuned

## Troubleshooting

### Container won't start

```bash
# Check logs
docker logs <container_id>

# Inspect with interactive shell
docker run -it todo-app:dev /bin/sh
```

### Metrics not appearing

```bash
# Verify metrics endpoint
curl http://localhost:5000/metrics

# Check if Prometheus can scrape
docker exec <container_id> wget -O- http://localhost:5000/metrics
```

### DynamoDB connection issues

```bash
# Verify AWS credentials
docker exec <container_id> env | grep AWS

# Check network connectivity
docker exec <container_id> curl -v http://dynamodb.amazonaws.com
```

## Deploying to Kubernetes

Use the manifests provided:

```bash
# Deploy updated application
kubectl apply -f kube_manifest/manifest/deployment.yaml
kubectl apply -f kube_manifest/manifest/service.yaml

# Verify deployment
kubectl get pods -l app=todo-app
kubectl logs -f deployment/todo-app
```

## Next Steps

1. **Push image to registry**:
   ```bash
   docker push your-registry/todo-app:latest
   ```

2. **Update Kubernetes manifests** with new image

3. **Deploy monitoring**:
   ```bash
   kubectl apply -f kube_manifest/manifest/prometheus-config.yaml
   kubectl apply -f kube_manifest/manifest/grafana-deployment.yaml
   ```

4. **Verify everything**:
   ```bash
   kubectl port-forward svc/grafana-service 3000:80 -n monitoring
   # Open http://localhost:3000
   ```
