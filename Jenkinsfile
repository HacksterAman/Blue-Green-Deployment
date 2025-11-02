pipeline {
    agent any
    
    environment {
        IMAGE_NAME = 'blue-green-app'
        VERSION = "v1.${BUILD_NUMBER}"
        HEALTH_CHECK_RETRIES = '5'
        HEALTH_CHECK_DELAY = '10'
    }
    
    stages {
        stage('Initialization') {
            steps {
                script {
                    echo "Starting Blue-Green Deployment Pipeline"
                    echo "Build: ${BUILD_NUMBER} | Version: ${VERSION}"
                }
            }
        }
        
        stage('Checkout') {
            steps {
                checkout scm
                script {
                    env.GIT_COMMIT_HASH = sh(
                        script: 'git rev-parse --short HEAD',
                        returnStdout: true
                    ).trim()
                    echo "Checked out commit: ${GIT_COMMIT_HASH}"
                }
            }
        }
        
        stage('Validation') {
            steps {
                script {
                    echo "Validating required files..."
                    sh """
                        test -f Dockerfile && test -f package.json && test -f app.js
                        test -f k8s/blue-deployment.yaml && test -f k8s/green-deployment.yaml && test -f k8s/service.yaml
                        echo "Validation passed"
                    """
                }
            }
        }
        
        stage('Build Docker Image') {
            steps {
                script {
                    echo "Building Docker image: ${IMAGE_NAME}:${VERSION}"
                    sh """
                        eval \$(minikube -p minikube docker-env)
                        docker build -t ${IMAGE_NAME}:${VERSION} -t ${IMAGE_NAME}:latest .
                        docker images | grep ${IMAGE_NAME}
                    """
                }
            }
        }
        
        stage('Determine Active Environment') {
            steps {
                script {
                    echo "Determining active environment..."
                    def activeEnv = sh(
                        script: "kubectl get service app-service -o jsonpath='{.spec.selector.environment}' 2>/dev/null || echo 'blue'",
                        returnStdout: true
                    ).trim()
                    
                    env.ACTIVE_ENV = activeEnv
                    env.TARGET_ENV = (activeEnv == 'blue') ? 'green' : 'blue'
                    
                    echo "Active: ${ACTIVE_ENV} | Target: ${TARGET_ENV}"
                }
            }
        }
        
        stage('Backup Current State') {
            steps {
                script {
                    echo "Backing up current state..."
                    sh """
                        kubectl get service app-service -o yaml > /tmp/service-backup-${BUILD_NUMBER}.yaml
                        kubectl get deployment ${ACTIVE_ENV}-deployment -o yaml > /tmp/${ACTIVE_ENV}-deployment-backup-${BUILD_NUMBER}.yaml
                    """
                }
            }
        }
        
        stage('Update Target Deployment') {
            steps {
                script {
                    echo "Deploying to ${TARGET_ENV}: ${VERSION}"
                    sh """
                        kubectl set image deployment/${TARGET_ENV}-deployment app=${IMAGE_NAME}:${VERSION}
                        kubectl set env deployment/${TARGET_ENV}-deployment VERSION=${VERSION}
                        kubectl rollout status deployment/${TARGET_ENV}-deployment --timeout=300s
                    """
                }
            }
        }
        
        stage('Health Check') {
            steps {
                script {
                    echo "Running health checks on ${TARGET_ENV}..."
                    sh """
                        kubectl wait --for=condition=available --timeout=300s deployment/${TARGET_ENV}-deployment
                        TARGET_POD=\$(kubectl get pods -l environment=${TARGET_ENV} -o jsonpath='{.items[0].metadata.name}')
                        kubectl exec \$TARGET_POD -- wget -q -O- http://localhost:3000/health
                        kubectl exec \$TARGET_POD -- wget -q -O- http://localhost:3000/api/info
                    """
                }
            }
        }
        
        stage('Approval') {
            steps {
                timeout(time: 30, unit: 'MINUTES') {
                    input message: "Switch traffic from ${ACTIVE_ENV} to ${TARGET_ENV}?", ok: 'Proceed'
                }
            }
        }
        
        stage('Switch Traffic') {
            steps {
                script {
                    echo "Switching traffic to ${TARGET_ENV}..."
                    sh """
                        kubectl patch service app-service -p '{"spec":{"selector":{"environment":"${TARGET_ENV}"}}}'
                        sleep 5
                    """
                }
            }
        }
        
        stage('Verify') {
            steps {
                script {
                    echo "Verifying deployment..."
                    sh """
                        CURRENT_ENV=\$(kubectl get service app-service -o jsonpath='{.spec.selector.environment}')
                        if [ "\$CURRENT_ENV" != "${TARGET_ENV}" ]; then
                            echo "ERROR: Service not pointing to ${TARGET_ENV}"
                            exit 1
                        fi
                        kubectl get pods -l app=blue-green-app
                        kubectl get service app-service
                    """
                }
            }
        }
    }
    
    post {
        success {
            script {
                echo "Deployment successful"
                echo "Version: ${VERSION} | Active: ${TARGET_ENV} | Standby: ${ACTIVE_ENV}"
                sh """
                    echo "Access: kubectl port-forward svc/app-service 8080:80"
                    echo "Rollback: kubectl patch service app-service -p '{\"spec\":{\"selector\":{\"environment\":\"${ACTIVE_ENV}\"}}}'"
                """
            }
        }
        failure {
            script {
                echo "Deployment failed - rolling back to ${ACTIVE_ENV}"
                sh """
                    kubectl patch service app-service -p '{"spec":{"selector":{"environment":"${ACTIVE_ENV}"}}}' || true
                    if [ -f /tmp/service-backup-${BUILD_NUMBER}.yaml ]; then
                        kubectl apply -f /tmp/service-backup-${BUILD_NUMBER}.yaml || true
                    fi
                """
            }
        }
        always {
            script {
                sh """
                    ls -t /tmp/service-backup-*.yaml 2>/dev/null | tail -n +6 | xargs rm -f || true
                    ls -t /tmp/*-deployment-backup-*.yaml 2>/dev/null | tail -n +6 | xargs rm -f || true
                """
                archiveArtifacts artifacts: 'deployment-logs-*.txt', allowEmptyArchive: true
            }
        }
    }
}

