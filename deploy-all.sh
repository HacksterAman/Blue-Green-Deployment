#!/bin/bash
set -e

echo "Blue-Green Deployment Setup"
echo "==========================="

# Check prerequisites
command -v minikube >/dev/null 2>&1 || { echo "ERROR: minikube not installed"; exit 1; }
command -v kubectl >/dev/null 2>&1 || { echo "ERROR: kubectl not installed"; exit 1; }
command -v docker >/dev/null 2>&1 || { echo "ERROR: docker not installed"; exit 1; }

# Check and fix minikube
echo "Checking minikube status..."
if ! minikube status &>/dev/null; then
    echo "Minikube not running. Starting fresh..."
    minikube delete &>/dev/null || true
    minikube start --driver=docker --cpus=4 --memory=4096
else
    echo "Minikube is running"
fi

# Use minikube's Docker daemon
eval $(minikube -p minikube docker-env)

# Build Docker image
echo "Building application image..."
docker build -t blue-green-app:latest .

# Deploy Kubernetes resources
echo "Deploying to Kubernetes..."
kubectl apply -f k8s/jenkins-service-account.yaml
kubectl apply -f k8s/blue-deployment.yaml
kubectl apply -f k8s/green-deployment.yaml
kubectl apply -f k8s/service.yaml

# Wait for deployments
echo "Waiting for deployments..."
kubectl wait --for=condition=available --timeout=300s deployment/blue-deployment
kubectl wait --for=condition=available --timeout=300s deployment/green-deployment

# Show status
echo ""
echo "Deployment complete!"
echo "===================="
kubectl get pods -l app=blue-green-app
echo ""
kubectl get svc app-service
echo ""
echo "Active environment: $(kubectl get svc app-service -o jsonpath='{.spec.selector.environment}')"
echo ""
echo "Access application:"
echo "  kubectl port-forward svc/app-service 8080:80"
echo "  Then visit: http://localhost:8080"