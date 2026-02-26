# Monitoring Stack Deployment Guide

This guide explains how to deploy the Prometheus & Grafana monitoring stack for your ToDo App.

## Prerequisites

- Kubernetes cluster (EKS) running
- kubectl configured
- Helm (optional, for advanced deployments)

## Deployment Order

Deploy the monitoring components in the following order:

### 1. Deploy Updated ToDo App with Metrics
```bash
# Update deployment with Prometheus annotations and metrics port
kubectl apply -f kube_manifest/manifest/deployment.yaml

# Update service to expose metrics port
kubectl apply -f kube_manifest/manifest/service.yaml
```

### 2. Deploy Prometheus
```bash
# Deploy Prometheus monitoring service
kubectl apply -f kube_manifest/manifest/prometheus-config.yaml
```

**Verify Prometheus is running:**
```bash
kubectl get pods -n monitoring
kubectl get svc -n monitoring
```

**Access Prometheus:**
```bash
# Get the external IP of prometheus-service
kubectl get svc prometheus-service -n monitoring
# Open http://<EXTERNAL_IP>:9090 in your browser
```

### 3. Deploy Grafana
```bash
# Deploy Grafana with pre-configured datasources
kubectl apply -f kube_manifest/manifest/grafana-deployment.yaml
```

**Verify Grafana is running:**
```bash
kubectl get pods -n monitoring -l app=grafana
kubectl get svc grafana-service -n monitoring
```

**Access Grafana:**
```bash
# Get the external IP of grafana-service
kubectl get svc grafana-service -n monitoring
# Open http://<EXTERNAL_IP>:80 in your browser
# Default credentials: admin / admin123
# CHANGE THE PASSWORD IMMEDIATELY IN PRODUCTION!
```

### 4. Deploy AlertManager (Optional)
```bash
# Deploy AlertManager for alert routing
kubectl apply -f kube_manifest/manifest/alertmanager-config.yaml
```

## Monitoring Dashboards

### Pre-configured Metrics

The system automatically collects:

**Application Metrics:**
- HTTP Requests Per Second
- Error Rate (5xx errors)
- Response Time (P95, P99)
- Request Latency Distribution

**Infrastructure Metrics:**
- Pod CPU Usage
- Pod Memory Usage
- Network I/O
- Disk Usage

**DynamoDB Metrics:**
- Read/Write Operations
- Throttling Events
- Item Count
- Storage Size

### Creating Custom Dashboards in Grafana

1. Open Grafana (http://<GRAFANA_IP>)
2. Go to **Dashboards** > **New Dashboard**
3. Click **Add Panel**
4. Set Data Source to "Prometheus"
5. Enter Prometheus queries like:
   ```
   rate(http_requests_total[5m])
   ```
6. Customize visualization and save

## Key PromQL Queries

```promql
# Request rate
rate(http_requests_total[5m])

# Error rate
rate(http_requests_total{status=~"5.."}[5m]) / rate(http_requests_total[5m])

# P95 Response time
histogram_quantile(0.95, http_request_duration_seconds_bucket)

# Pod memory usage
container_memory_usage_bytes{pod=~"todo-app.*"} / 1024 / 1024

# DynamoDB read capacity
dynamodb_consumed_read_capacity_units{table_name="todos-table-prod"}

# DynamoDB write capacity
dynamodb_consumed_write_capacity_units{table_name="todos-table-prod"}
```

## Alerts Configuration

Alerts are defined in `prometheus-config.yaml` and include:

- **HighErrorRate**: Error rate > 5% for 5 minutes
- **PodCrashLooping**: Pod restarts frequently
- **HighMemoryUsage**: Container memory > 90% of limit
- **DynamoDBThrottling**: Write capacity throttling detected

## Kubernetes Service Discovery

Prometheus automatically discovers and scrapes metrics from:

1. **ToDo App pods** - via pod annotations:
   ```yaml
   annotations:
     prometheus.io/scrape: "true"
     prometheus.io/port: "9090"
     prometheus.io/path: "/metrics"
   ```

2. **Kubernetes API Server**
3. **Kubernetes Nodes**
4. **Prometheus itself**

## Storage & Retention

- **Prometheus**: 15 days retention (configurable in `--storage.tsdb.retention.time`)
- **Grafana**: Dashboards stored in Kubernetes ConfigMap/PVC
- **AlertManager**: Alert history kept for 7 days

## Troubleshooting

### Prometheus not scraping metrics
```bash
# Check Prometheus logs
kubectl logs -f deployment/prometheus -n monitoring

# Verify pod annotations
kubectl get pod <todo-app-pod> -o jsonpath='{.metadata.annotations}'

# Check Prometheus status
kubectl port-forward -n monitoring svc/prometheus-service 9090:9090
# Open http://localhost:9090/status/targets
```

### Grafana datasource connection issues
```bash
# Verify Prometheus service is accessible
kubectl run -it --rm debug --image=busybox --restart=Never -n monitoring -- \
  wget -O- http://prometheus-service:9090

# Check Grafana datasource logs
kubectl logs -f deployment/grafana -n monitoring
```

### High disk usage
```bash
# Check storage usage
kubectl exec -it deployment/prometheus -n monitoring -- \
  du -sh /prometheus

# Reduce retention time in prometheus-config.yaml
# Change: --storage.tsdb.retention.time=15d to =7d
```

## Production Recommendations

1. **Change Grafana Admin Password**
   ```bash
   kubectl patch secret grafana-secret -n monitoring \
     -p '{"stringData":{"admin-password":"<new-password>"}}'
   ```

2. **Configure Persistence**
   - Replace `emptyDir` with PersistentVolume for Prometheus and Grafana
   - Ensures data survives pod restarts

3. **Enable TLS/SSL**
   - Configure Ingress with SSL certificates
   - Secure communication to dashboards

4. **Set up AlertManager Webhooks**
   - Configure Slack, PagerDuty, or email notifications
   - Update `alertmanager-config.yaml` with webhook URLs

5. **Resource Limits**
   - Review and adjust memory/CPU limits based on your cluster size
   - Monitor actual usage and optimize

6. **Enable RBAC**
   - Ensure RBAC policies are properly configured
   - Limit service account permissions

## Next Steps

- Create user-specific dashboards for different teams
- Set up alert routing for on-call engineers
- Configure backup strategy for Grafana dashboards
- Implement log aggregation (ELK/Loki) alongside metrics
