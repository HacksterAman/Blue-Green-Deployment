const express = require('express');
const { execSync } = require('child_process');
const app = express();
const PORT = process.env.PORT || 3000;
const VERSION = process.env.VERSION || 'v1.0';
const ENVIRONMENT = process.env.ENVIRONMENT || 'unknown';

app.use(express.json());

// API endpoint for JSON response
app.get('/api/info', (req, res) => {
  res.json({
    message: 'Hello from Blue-Green Deployment!',
    version: VERSION,
    environment: ENVIRONMENT,
    timestamp: new Date().toISOString(),
    container: require('os').hostname()
  });
});

// Get current active environment from service
app.get('/api/active-env', (req, res) => {
  try {
    const activeEnv = execSync(
      "kubectl get service app-service -o jsonpath='{.spec.selector.environment}' 2>/dev/null || echo 'unknown'",
      { encoding: 'utf-8' }
    ).trim();
    res.json({ activeEnvironment: activeEnv });
  } catch (error) {
    res.json({ activeEnvironment: ENVIRONMENT });
  }
});

// Switch traffic between environments
app.post('/api/switch-env', (req, res) => {
  const { targetEnv } = req.body;
  
  if (targetEnv !== 'blue' && targetEnv !== 'green') {
    return res.status(400).json({ error: 'Invalid environment' });
  }
  
  try {
    execSync(
      `kubectl patch service app-service -p '{"spec":{"selector":{"environment":"${targetEnv}"}}}'`,
      { encoding: 'utf-8' }
    );
    res.json({ 
      success: true, 
      message: `Traffic switched to ${targetEnv}`,
      activeEnvironment: targetEnv
    });
  } catch (error) {
    res.status(500).json({ 
      error: 'Failed to switch environment',
      details: error.message 
    });
  }
});

// Main web interface
app.get('/', (req, res) => {
  const bgColor = ENVIRONMENT === 'blue' ? '#0066cc' : ENVIRONMENT === 'green' ? '#00cc66' : '#6600cc';
  const envName = ENVIRONMENT.toUpperCase();
  
  res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Blue-Green Deployment - ${envName}</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, ${bgColor} 0%, #1a1a2e 100%);
            color: white;
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: center;
            padding: 20px;
        }
        
        .container {
            max-width: 800px;
            width: 100%;
            background: rgba(255, 255, 255, 0.1);
            backdrop-filter: blur(10px);
            border-radius: 20px;
            padding: 40px;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
            border: 1px solid rgba(255, 255, 255, 0.2);
        }
        
        .header {
            text-align: center;
            margin-bottom: 40px;
        }
        
        h1 {
            font-size: 48px;
            margin-bottom: 10px;
            text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
        }
        
        .subtitle {
            font-size: 20px;
            opacity: 0.9;
        }
        
        .info-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
            gap: 20px;
            margin: 30px 0;
        }
        
        .info-card {
            background: rgba(255, 255, 255, 0.15);
            padding: 25px;
            border-radius: 15px;
            text-align: center;
        }
        
        .info-label {
            font-size: 14px;
            opacity: 0.8;
            margin-bottom: 10px;
            text-transform: uppercase;
            letter-spacing: 1px;
        }
        
        .info-value {
            font-size: 24px;
            font-weight: bold;
        }
        
        .environment-badge {
            display: inline-block;
            padding: 10px 30px;
            background: rgba(255, 255, 255, 0.2);
            border-radius: 50px;
            font-size: 32px;
            font-weight: bold;
            margin: 20px 0;
            border: 2px solid rgba(255, 255, 255, 0.3);
        }
        
        .status-indicator {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 10px;
            margin: 20px 0;
        }
        
        .status-dot {
            width: 12px;
            height: 12px;
            background: #00ff00;
            border-radius: 50%;
            animation: blink 1.5s infinite;
        }
        
        @keyframes blink {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.3; }
        }
        
        .switch-section {
            margin: 40px 0;
            padding: 30px;
            background: rgba(255, 255, 255, 0.15);
            border-radius: 15px;
            text-align: center;
        }
        
        .switch-section h2 {
            margin-bottom: 20px;
            font-size: 24px;
        }
        
        .switch-buttons {
            display: flex;
            justify-content: center;
            gap: 20px;
            margin-top: 20px;
        }
        
        .env-button {
            padding: 15px 40px;
            font-size: 18px;
            font-weight: bold;
            border: 2px solid rgba(255, 255, 255, 0.5);
            border-radius: 10px;
            cursor: pointer;
            transition: all 0.3s ease;
            color: white;
        }
        
        .env-button.blue {
            background: rgba(0, 102, 204, 0.5);
        }
        
        .env-button.green {
            background: rgba(0, 204, 102, 0.5);
        }
        
        .env-button.active {
            border-width: 4px;
            box-shadow: 0 0 20px rgba(255, 255, 255, 0.5);
            transform: scale(1.05);
        }
        
        .env-button:hover:not(.active) {
            opacity: 0.8;
            transform: scale(1.02);
        }
        
        .env-button:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
        
        .active-label {
            display: inline-block;
            margin-left: 10px;
            padding: 5px 15px;
            background: rgba(0, 255, 0, 0.3);
            border-radius: 15px;
            font-size: 14px;
        }
        
        .message {
            margin-top: 20px;
            padding: 15px;
            border-radius: 10px;
            display: none;
        }
        
        .message.success {
            background: rgba(0, 255, 0, 0.2);
            border: 1px solid rgba(0, 255, 0, 0.5);
        }
        
        .message.error {
            background: rgba(255, 0, 0, 0.2);
            border: 1px solid rgba(255, 0, 0, 0.5);
        }
        
        .api-link {
            margin-top: 30px;
            text-align: center;
        }
        
        .api-link a {
            color: white;
            text-decoration: none;
            background: rgba(255, 255, 255, 0.2);
            padding: 12px 30px;
            border-radius: 25px;
            display: inline-block;
            transition: all 0.3s ease;
            border: 1px solid rgba(255, 255, 255, 0.3);
            margin: 5px;
        }
        
        .api-link a:hover {
            background: rgba(255, 255, 255, 0.3);
        }
        
        .timestamp {
            text-align: center;
            margin-top: 30px;
            opacity: 0.7;
            font-size: 14px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Blue-Green Deployment</h1>
            <p class="subtitle">CI/CD Pipeline with Jenkins & Kubernetes</p>
        </div>
        
        <div style="text-align: center;">
            <div class="environment-badge">${envName} ENVIRONMENT</div>
            <div class="status-indicator">
                <div class="status-dot"></div>
                <span>Active & Healthy</span>
            </div>
        </div>
        
        <div class="info-grid">
            <div class="info-card">
                <div class="info-label">Version</div>
                <div class="info-value">${VERSION}</div>
            </div>
            <div class="info-card">
                <div class="info-label">Environment</div>
                <div class="info-value">${envName}</div>
            </div>
            <div class="info-card">
                <div class="info-label">Container</div>
                <div class="info-value" style="font-size: 16px;">${require('os').hostname()}</div>
            </div>
            <div class="info-card">
                <div class="info-label">Port</div>
                <div class="info-value">${PORT}</div>
            </div>
        </div>
        
        <div class="switch-section">
            <h2>Switch Active Environment</h2>
            <p style="opacity: 0.8; margin-bottom: 20px;">Click to route traffic to the selected environment</p>
            <div class="switch-buttons">
                <button class="env-button blue" id="blueBtn" onclick="switchEnvironment('blue')">
                    BLUE
                    <span class="active-label" id="blueActive" style="display: none;">ACTIVE</span>
                </button>
                <button class="env-button green" id="greenBtn" onclick="switchEnvironment('green')">
                    GREEN
                    <span class="active-label" id="greenActive" style="display: none;">ACTIVE</span>
                </button>
            </div>
            <div class="message" id="message"></div>
        </div>
        
        <div class="api-link">
            <a href="/api/info">View JSON API</a>
            <a href="/health">Health Check</a>
        </div>
        
        <div class="timestamp">
            Last Updated: <span id="timestamp"></span>
        </div>
    </div>
    
    <script>
        let currentActive = '${ENVIRONMENT}';
        
        async function loadActiveEnvironment() {
            try {
                const response = await fetch('/api/active-env');
                const data = await response.json();
                currentActive = data.activeEnvironment;
                updateButtonStates();
            } catch (error) {
                console.error('Failed to load active environment:', error);
            }
        }
        
        function updateButtonStates() {
            const blueBtn = document.getElementById('blueBtn');
            const greenBtn = document.getElementById('greenBtn');
            const blueActive = document.getElementById('blueActive');
            const greenActive = document.getElementById('greenActive');
            
            blueBtn.classList.remove('active');
            greenBtn.classList.remove('active');
            blueActive.style.display = 'none';
            greenActive.style.display = 'none';
            
            if (currentActive === 'blue') {
                blueBtn.classList.add('active');
                blueActive.style.display = 'inline-block';
            } else if (currentActive === 'green') {
                greenBtn.classList.add('active');
                greenActive.style.display = 'inline-block';
            }
        }
        
        async function switchEnvironment(targetEnv) {
            if (targetEnv === currentActive) {
                showMessage('Already active on ' + targetEnv.toUpperCase(), 'success');
                return;
            }
            
            const blueBtn = document.getElementById('blueBtn');
            const greenBtn = document.getElementById('greenBtn');
            blueBtn.disabled = true;
            greenBtn.disabled = true;
            
            showMessage('Switching to ' + targetEnv.toUpperCase() + '...', 'success');
            
            try {
                const response = await fetch('/api/switch-env', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ targetEnv })
                });
                
                const data = await response.json();
                
                if (data.success) {
                    currentActive = targetEnv;
                    updateButtonStates();
                    showMessage('Successfully switched to ' + targetEnv.toUpperCase() + '! Reloading in 3 seconds...', 'success');
                    
                    // Auto-reload after connection restarts
                    setTimeout(() => {
                        location.reload();
                    }, 3000);
                } else {
                    showMessage('Failed to switch: ' + (data.error || 'Unknown error'), 'error');
                    blueBtn.disabled = false;
                    greenBtn.disabled = false;
                }
            } catch (error) {
                showMessage('Error: ' + error.message, 'error');
                blueBtn.disabled = false;
                greenBtn.disabled = false;
            }
        }
        
        function showMessage(text, type) {
            const message = document.getElementById('message');
            message.textContent = text;
            message.className = 'message ' + type;
            message.style.display = 'block';
            
            setTimeout(() => {
                message.style.display = 'none';
            }, 5000);
        }
        
        function updateTimestamp() {
            const now = new Date().toISOString();
            document.getElementById('timestamp').textContent = now;
        }
        
        updateTimestamp();
        setInterval(updateTimestamp, 1000);
        loadActiveEnvironment();
        setInterval(loadActiveEnvironment, 5000);
    </script>
</body>
</html>
  `);
});

app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'healthy',
    version: VERSION,
    environment: ENVIRONMENT,
    uptime: process.uptime()
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT} - Version ${VERSION} - Environment: ${ENVIRONMENT}`);
});

