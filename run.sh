#!/bin/bash

echo "Starting Blue-Green Application with Auto-Reload..."
echo "Access at: http://localhost:8080"
echo ""

# Clean up any existing port-forwards
pkill -f "kubectl port-forward svc/app-service" 2>/dev/null

# Function to start port-forward
start_portforward() {
    kubectl port-forward svc/app-service 8080:80 &
    PF_PID=$!
    echo "[$(date +%H:%M:%S)] Port-forward started (PID: $PF_PID)"
}

# Function to restart port-forward
restart_portforward() {
    echo "[$(date +%H:%M:%S)] Detected environment switch - restarting connection..."
    pkill -f "kubectl port-forward svc/app-service" 2>/dev/null
    sleep 1
    start_portforward
    echo "[$(date +%H:%M:%S)] Ready! Refresh your browser to see changes."
}

# Start initial port-forward
start_portforward

# Monitor for environment switches
LAST_ENV=$(kubectl get svc app-service -o jsonpath='{.spec.selector.environment}' 2>/dev/null)
echo "[$(date +%H:%M:%S)] Monitoring active environment: $LAST_ENV"
echo ""

while true; do
    sleep 2
    CURRENT_ENV=$(kubectl get svc app-service -o jsonpath='{.spec.selector.environment}' 2>/dev/null)
    
    if [ "$CURRENT_ENV" != "$LAST_ENV" ] && [ -n "$CURRENT_ENV" ]; then
        restart_portforward
        LAST_ENV=$CURRENT_ENV
    fi
done
