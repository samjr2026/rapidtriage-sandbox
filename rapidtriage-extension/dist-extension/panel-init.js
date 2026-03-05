        // Initialize
        document.getElementById('time').textContent = new Date().toLocaleString();
        
        const chromeVersion = navigator.userAgent.match(/Chrome\/(\d+)/);
        document.getElementById('chrome-version').textContent = chromeVersion ? chromeVersion[1] : 'Unknown';
        
        // Function to determine the correct API base URL
        function getApiBaseUrl(url) {
            // Check if URL is local development
            if (!url || 
                url.startsWith('http://localhost') || 
                url.startsWith('http://127.0.0.1') || 
                url.startsWith('file://') ||
                url.startsWith('chrome://') ||
                url.startsWith('chrome-extension://')) {
                // Use local server for local development
                return 'http://localhost:3025';
            }
            // Use remote server for all other URLs
            return 'https://rapidtriage.me';
        }
        
        // Function to test connection with fallback
        async function fetchWithFallback(primaryUrl, fallbackUrl, options = {}) {
            try {
                const response = await fetch(primaryUrl, { ...options, timeout: 5000 });
                if (response.ok) {
                    return { response, usedUrl: primaryUrl };
                }
                throw new Error(`Server returned ${response.status}`);
            } catch (primaryError) {
                console.log(`Primary server failed (${primaryUrl}):`, primaryError.message);
                if (fallbackUrl && fallbackUrl !== primaryUrl) {
                    try {
                        console.log(`Trying fallback server (${fallbackUrl})...`);
                        const response = await fetch(fallbackUrl, options);
                        if (response.ok) {
                            return { response, usedUrl: fallbackUrl };
                        }
                    } catch (fallbackError) {
                        console.log(`Fallback server also failed:`, fallbackError.message);
                    }
                }
                throw primaryError;
            }
        }
        
        function addLog(message, type = 'info') {
            const logs = document.getElementById('logs');
            const logDiv = document.createElement('div');
            logDiv.className = 'log';
            logDiv.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
            logs.insertBefore(logDiv, logs.firstChild);
        }
        
        function setButtonLoading(buttonElement, loading = true) {
            if (!buttonElement) return;
            
            if (loading) {
                buttonElement.classList.add('loading');
                buttonElement.disabled = true;
                buttonElement.setAttribute('data-original-text', buttonElement.textContent);
            } else {
                buttonElement.classList.remove('loading');
                buttonElement.disabled = false;
                const originalText = buttonElement.getAttribute('data-original-text');
                if (originalText) {
                    buttonElement.textContent = originalText;
                }
            }
        }
        
        async function testServer(button) {
            if (button) setButtonLoading(button, true);
            addLog('Testing server connection...');
            
            try {
                // Get current URL
                const currentUrl = window.location?.href || '';
                const primaryUrl = getApiBaseUrl(currentUrl);
                const fallbackUrl = primaryUrl === 'http://localhost:3025' 
                    ? 'https://rapidtriage.me' 
                    : 'http://localhost:3025';
                
                const { response, usedUrl } = await fetchWithFallback(
                    `${primaryUrl}/.identity`,
                    `${fallbackUrl}/.identity`
                );
                
                const data = await response.json();
                addLog(`✅ Connected to ${usedUrl}: ${data.name} v${data.version}`);
                
            } catch (error) {
                addLog(`❌ Connection failed: ${error.message}`);
            } finally {
                if (button) setButtonLoading(button, false);
            }
        }
        
        function clearLogs(button) {
            if (button) setButtonLoading(button, true);
            document.getElementById('logs').innerHTML = '';
            addLog('Logs cleared');
            
            setTimeout(() => {
                if (button) setButtonLoading(button, false);
            }, 300);
        }
        
        function takeScreenshot() {
            addLog('📷 Taking screenshot...');
            
            // For DevTools panel, we need to use the inspected window
            const tabId = chrome.devtools.inspectedWindow.tabId;
            
            chrome.runtime.sendMessage({
                type: 'CAPTURE_SCREENSHOT',
                tabId: tabId
            }, function(response) {
                if (chrome.runtime.lastError) {
                    addLog(`❌ Screenshot failed: ${chrome.runtime.lastError.message}`);
                } else if (response && response.success) {
                    addLog('✅ Screenshot captured and sent to server');
                    addLog(`📁 Saved as: ${response.path || 'screenshot.png'}`);
                } else {
                    addLog(`❌ Screenshot failed: ${response?.error || 'Unknown error'}`);
                }
            });
        }
        
        function openDevTools() {
            addLog('Opening DevTools...');
            chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
                chrome.debugger.attach({tabId: tabs[0].id}, '1.0', function() {
                    if (chrome.runtime.lastError) {
                        addLog(`❌ DevTools failed: ${chrome.runtime.lastError.message}`);
                    } else {
                        addLog('✅ DevTools opened (press F12 to see)');
                    }
                });
            });
        }
        
        async function runLighthouseAudit() {
            addLog('🔍 Starting Lighthouse audit...');
            
            try {
                // Get URL from inspected window
                const currentUrl = window.location?.href || '';
                addLog(`📊 Auditing: ${currentUrl}`);
                
                // Determine API endpoint based on URL
                const apiBaseUrl = getApiBaseUrl(currentUrl);
                const fallbackUrl = apiBaseUrl === 'http://localhost:3025' 
                    ? 'https://rapidtriage.me' 
                    : 'http://localhost:3025';
                
                addLog(`🔗 Using API: ${apiBaseUrl}`);
                
                const { response, usedUrl } = await fetchWithFallback(
                    `${apiBaseUrl}/api/lighthouse`,
                    `${fallbackUrl}/api/lighthouse`,
                    {
                        method: 'POST',
                        headers: {'Content-Type': 'application/json'},
                        body: JSON.stringify({url: currentUrl})
                    }
                );
                
                addLog(`✅ Connected to: ${usedUrl}`);
                
                if (!response.ok) {
                    throw new Error(`Server error: ${response.status}`);
                }
                
                const data = await response.json();
                
                if (data.success) {
                    const scores = data.data.scores;
                    const metrics = data.data.metrics;
                    
                    addLog('✅ Lighthouse Audit Complete:');
                    addLog(`  🏃 Performance: ${scores.performance}/100`);
                    addLog(`  ♿ Accessibility: ${scores.accessibility}/100`);
                    addLog(`  🎯 Best Practices: ${scores.bestPractices}/100`);
                    addLog(`  🔍 SEO: ${scores.seo}/100`);
                    addLog(`  ⏱️ Load Time: ${metrics.loadTime}ms`);
                } else {
                    addLog(`❌ Lighthouse failed: ${data.error}`);
                }
            } catch (error) {
                addLog(`❌ Lighthouse error: ${error.message}`);
                addLog(`💡 Tip: Check if server is accessible`);
            }
        }
        
        async function getConsoleLogs() {
            addLog('📋 Getting console logs...');
            
            try {
                // Get URL from inspected window
                const currentUrl = window.location?.href || '';
                addLog(`🔍 Analyzing console logs for: ${currentUrl}`);
                
                // Determine API endpoint based on URL
                const apiBaseUrl = getApiBaseUrl(currentUrl);
                const fallbackUrl = apiBaseUrl === 'http://localhost:3025' 
                    ? 'https://rapidtriage.me' 
                    : 'http://localhost:3025';
                
                addLog(`🔗 Using API: ${apiBaseUrl}`);
                
                const { response, usedUrl } = await fetchWithFallback(
                    `${apiBaseUrl}/api/console-logs`,
                    `${fallbackUrl}/api/console-logs`,
                    {
                        method: 'POST',
                        headers: {'Content-Type': 'application/json'},
                        body: JSON.stringify({url: currentUrl})
                    }
                );
                
                addLog(`✅ Connected to: ${usedUrl}`);
                
                if (!response.ok) {
                    throw new Error(`Server error: ${response.status}`);
                }
                
                const data = await response.json();
                
                if (data.success) {
                    const logs = data.data.logs;
                    addLog(`✅ Found ${logs.length} console entries:`);
                    
                    if (logs.length === 0) {
                        addLog('  📝 No console messages found');
                    } else {
                        // Group by log level
                        const byLevel = logs.reduce((acc, log) => {
                            acc[log.level] = (acc[log.level] || 0) + 1;
                            return acc;
                        }, {});
                        
                        Object.entries(byLevel).forEach(([level, count]) => {
                            const emoji = level === 'error' ? '❌' : level === 'warn' ? '⚠️' : level === 'info' ? 'ℹ️' : '📝';
                            addLog(`  ${emoji} ${level}: ${count} messages`);
                        });
                        
                        // Show last few messages
                        addLog('  📃 Recent messages:');
                        logs.slice(-5).forEach(log => {
                            const emoji = log.level === 'error' ? '❌' : log.level === 'warn' ? '⚠️' : '📝';
                            addLog(`    ${emoji} ${log.text.substring(0, 60)}${log.text.length > 60 ? '...' : ''}`);
                        });
                    }
                } else {
                    addLog(`❌ Console logs failed: ${data.error}`);
                }
            } catch (error) {
                addLog(`❌ Console logs error: ${error.message}`);
                addLog(`💡 Tip: Check if server is accessible`);
            }
        }
        
        function inspectElement() {
            addLog('Element inspection ready - select an element on the page');
            chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
                addLog('💡 Click on any element on the page to inspect it');
            });
        }
        
        // Initial log
        addLog('RapidTriage panel initialized');
        
        // Auto test server
        setTimeout(testServer, 500);
    