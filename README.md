# Blue-Green Deployment with Jenkins & Kubernetes

Zero-downtime deployment system using Docker, Kubernetes, and Jenkins.

## Quick Start

```bash
./deploy-all.sh    # Deploy everything
./run.sh           # Access application at http://localhost:8080
```

## What It Does

Runs two identical environments (Blue & Green). Only one receives traffic. Deploy to inactive, test, then switch traffic instantly.

## How It Works

1. Both environments always running
2. Service routes traffic to one (active)
3. Deploy new version to inactive environment
4. Test automatically
5. Switch traffic with one click
6. Instant rollback if needed

## Switch Traffic Manually

```bash
# Web UI: Click Blue/Green buttons at http://localhost:8080
# (Automatically restarts connection - just refresh browser after ~3 seconds)

# Command line:
kubectl patch service app-service -p '{"spec":{"selector":{"environment":"green"}}}'
kubectl patch service app-service -p '{"spec":{"selector":{"environment":"blue"}}}'
```

**Auto-Reload:** `run.sh` monitors for switches and automatically restarts the connection. Just wait 2-3 seconds and refresh your browser!

## Jenkins Pipeline

Automates: Build → Deploy → Test → Approve → Switch

```bash
# Deploy Jenkins (optional)
kubectl apply -f k8s/jenkins-deployment.yaml
kubectl port-forward -n jenkins svc/jenkins 8080:8080
```

## Files

- `deploy-all.sh` - Deploy everything
- `run.sh` - Access application
- `Jenkinsfile` - CI/CD pipeline
- `Dockerfile` - Container image
- `app.js` - Node.js application
- `k8s/` - Kubernetes manifests

## Status Commands

```bash
kubectl get pods -l app=blue-green-app
kubectl get svc app-service
kubectl get svc app-service -o jsonpath='{.spec.selector.environment}'
```

## Cleanup

```bash
kubectl delete -f k8s/
minikube delete
```

