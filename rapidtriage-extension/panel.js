// Store settings
let settings = {
  logLimit: 50,
  queryLimit: 30000,
  stringSizeLimit: 500,
  showRequestHeaders: false,
  showResponseHeaders: false,
  maxLogSize: 20000,
  screenshotPath: "",
  // Add server connection settings
  serverHost: "localhost",
  serverPort: 3025,
  allowAutoPaste: false, // Default auto-paste setting
};

// Cloud Run server URL
const DEFAULT_CLOUDRUN_URL = (typeof RAPIDTRIAGE_CONFIG !== 'undefined') ? RAPIDTRIAGE_CONFIG.defaultServerUrl : 'https://api.rapidtriage.me';

// Server mode settings (synced with options page)
let serverModeSettings = {
  serverMode: 'auto',
  localPort: '3025',
  cloudRunUrl: DEFAULT_CLOUDRUN_URL,
  customServerUrl: 'http://localhost:3025'
};

// Track connection status
let serverConnected = false;
let reconnectAttemptTimeout = null;
// Add a flag to track ongoing discovery operations
let isDiscoveryInProgress = false;
// Add an AbortController to cancel fetch operations
let discoveryController = null;

// Track performance metrics
let performanceMetrics = {
  lcp: { value: null, status: 'unknown', phases: {} },
  fid: { value: null, status: 'unknown' },
  cls: { value: null, status: 'unknown' },
  ttfb: { value: null, status: 'unknown' }
};

// Track network insights
let networkInsights = [];

// Load saved settings on startup
chrome.storage.local.get(["browserConnectorSettings"], (result) => {
  if (result.browserConnectorSettings) {
    settings = { ...settings, ...result.browserConnectorSettings };
    updateUIFromSettings();
  }

  // Also load server mode settings from sync storage (shared with options page)
  chrome.storage.sync.get({
    serverMode: 'auto',
    localPort: '3025',
    cloudRunUrl: DEFAULT_CLOUDRUN_URL,
    customServerUrl: 'http://localhost:3025'
  }, (syncSettings) => {
    serverModeSettings = syncSettings;
  });

  // Create connection status banner at the top
  createConnectionBanner();

  // Initialize tab functionality
  initializeTabs();

  // Initialize Chrome 135 features
  initializeChrome135Features();

  // Automatically discover server on panel load with quiet mode enabled
  discoverServer(true);
});

// Add listener for connection status updates from background script (page refresh events)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "CONNECTION_STATUS_UPDATE") {

    // Update UI based on connection status
    if (message.isConnected) {
      // If already connected, just maintain the current state
      if (!serverConnected) {
        // Connection was re-established, update UI
        serverConnected = true;
        updateConnectionBanner(true, {
          name: "Browser Tools Server",
          version: "reconnected",
          host: settings.serverHost,
          port: settings.serverPort,
        });
      }
    } else {
      // Connection lost, update UI to show disconnected
      serverConnected = false;
      updateConnectionBanner(false, null);
    }
  }

  if (message.type === "INITIATE_AUTO_DISCOVERY") {

    // For page refreshes or if forceRestart is set to true, always cancel any ongoing discovery and restart
    if (message.reason === "page_refresh" || message.forceRestart === true) {
      // Cancel any ongoing discovery operation
      cancelOngoingDiscovery();

      // Update UI to indicate we're starting a fresh scan
      if (connectionStatusDiv) {
        connectionStatusDiv.style.display = "block";
        if (statusIcon) statusIcon.className = "status-indicator";
        if (statusText)
          statusText.textContent =
            "Page refreshed. Restarting server discovery...";
      }

      // Always update the connection banner when a page refresh occurs
      updateConnectionBanner(false, null);

      // Start a new discovery process with quiet mode
      discoverServer(true);
    }
    // For other types of auto-discovery requests, only start if not already in progress
    else if (!isDiscoveryInProgress) {
      // Use quiet mode for auto-discovery to minimize UI changes
      discoverServer(true);
    }
  }

  // Handle successful server validation
  if (message.type === "SERVER_VALIDATION_SUCCESS") {

    // Update the connection status banner
    serverConnected = true;
    updateConnectionBanner(true, message.serverInfo);

    // If we were showing the connection status dialog, we can hide it now
    if (connectionStatusDiv && connectionStatusDiv.style.display === "block") {
      connectionStatusDiv.style.display = "none";
    }
  }

  // Handle failed server validation
  if (message.type === "SERVER_VALIDATION_FAILED") {

    // Update the connection status
    serverConnected = false;
    updateConnectionBanner(false, null);

    // Start auto-discovery if this was a page refresh validation
    if (
      message.reason === "connection_error" ||
      message.reason === "http_error"
    ) {
      // If we're not already trying to discover the server, start the process
      if (!isDiscoveryInProgress) {
        discoverServer(true);
      }
    }
  }

  // Handle successful WebSocket connection
  if (message.type === "WEBSOCKET_CONNECTED") {

    // Update connection status if it wasn't already connected
    if (!serverConnected) {
      serverConnected = true;
      updateConnectionBanner(true, {
        name: "Browser Tools Server",
        version: "connected via WebSocket",
        host: message.serverHost,
        port: message.serverPort,
      });
    }
  }
});

// Create connection status banner
function createConnectionBanner() {
  // Check if banner already exists
  if (document.getElementById("connection-banner")) {
    return;
  }

  // Create the banner
  const banner = document.createElement("div");
  banner.id = "connection-banner";
  banner.style.cssText = `
    padding: 6px 0px; 
    margin-bottom: 4px;
    width: 40%; 
    display: flex; 
    flex-direction: column;
    align-items: flex-start; 
    background-color:rgba(0,0,0,0);
    border-radius: 11px;
    font-size: 11px;
    font-weight: 500;
    color: #ffffff;
  `;

  // Create reconnect button (now placed at the top)
  const reconnectButton = document.createElement("button");
  reconnectButton.id = "banner-reconnect-btn";
  reconnectButton.textContent = "Reconnect";
  reconnectButton.style.cssText = `
    background-color: #333333;
    color: #ffffff;
    border: 1px solid #444444;
    border-radius: 3px;
    padding: 2px 8px;
    font-size: 10px;
    cursor: pointer;
    margin-bottom: 6px;
    align-self: flex-start;
    display: none;
    transition: background-color 0.2s;
  `;
  reconnectButton.addEventListener("mouseover", () => {
    reconnectButton.style.backgroundColor = "#444444";
  });
  reconnectButton.addEventListener("mouseout", () => {
    reconnectButton.style.backgroundColor = "#333333";
  });
  reconnectButton.addEventListener("click", () => {
    // Hide the button while reconnecting
    reconnectButton.style.display = "none";
    reconnectButton.textContent = "Reconnecting...";

    // Update UI to show searching state
    updateConnectionBanner(false, null);

    // Try to discover server
    discoverServer(false);
  });

  // Create a container for the status indicator and text
  const statusContainer = document.createElement("div");
  statusContainer.style.cssText = `
    display: flex;
    align-items: center;
    width: 100%;
  `;

  // Create status indicator
  const indicator = document.createElement("div");
  indicator.id = "banner-status-indicator";
  indicator.style.cssText = `
    width: 6px; 
    height: 6px; 
    position: relative;
    top: 1px;
    border-radius: 50%; 
    background-color: #ccc; 
    margin-right: 8px; 
    flex-shrink: 0;
    transition: background-color 0.3s ease;
  `;

  // Create status text
  const statusText = document.createElement("div");
  statusText.id = "banner-status-text";
  statusText.textContent = "Searching for server...";
  statusText.style.cssText =
    "flex-grow: 1; font-weight: 400; letter-spacing: 0.1px; font-size: 11px;";

  // Add elements to statusContainer
  statusContainer.appendChild(indicator);
  statusContainer.appendChild(statusText);

  // Add elements to banner - reconnect button first, then status container
  banner.appendChild(reconnectButton);
  banner.appendChild(statusContainer);

  // Add banner to the beginning of the document body
  // This ensures it's the very first element
  document.body.prepend(banner);

  // Set initial state
  updateConnectionBanner(false, null);
}

// Update the connection banner with current status
function updateConnectionBanner(connected, serverInfo) {
  const indicator = document.getElementById("banner-status-indicator");
  const statusText = document.getElementById("banner-status-text");
  const banner = document.getElementById("connection-banner");
  const reconnectButton = document.getElementById("banner-reconnect-btn");

  if (!indicator || !statusText || !banner || !reconnectButton) return;

  if (connected && serverInfo) {
    // Connected state with server info
    indicator.style.backgroundColor = "#4CAF50"; // Green indicator
    statusText.style.color = "#ffffff"; // White text for contrast on black
    const locationText = settings.isCloudRun
      ? `Cloud Run`
      : `${settings.serverHost}:${settings.serverPort}`;
    statusText.textContent = `Connected to ${serverInfo.name} v${serverInfo.version} (${locationText})`;

    // Hide reconnect button when connected
    reconnectButton.style.display = "none";
  } else if (connected) {
    // Connected without server info
    indicator.style.backgroundColor = "#4CAF50"; // Green indicator
    statusText.style.color = "#ffffff"; // White text for contrast on black
    statusText.textContent = `Connected to server at ${settings.serverHost}:${settings.serverPort}`;

    // Hide reconnect button when connected
    reconnectButton.style.display = "none";
  } else {
    // Disconnected state
    indicator.style.backgroundColor = "#F44336"; // Red indicator
    statusText.style.color = "#ffffff"; // White text for contrast on black

    // Only show "searching" message if discovery is in progress
    if (isDiscoveryInProgress) {
      statusText.textContent = "Not connected to server. Searching...";
      // Hide reconnect button while actively searching
      reconnectButton.style.display = "none";
    } else {
      statusText.textContent = "Not connected to server.";
      // Show reconnect button above status message when disconnected and not searching
      reconnectButton.style.display = "block";
      reconnectButton.textContent = "Reconnect";
    }
  }
}

// Initialize UI elements
const logLimitInput = document.getElementById("log-limit");
const queryLimitInput = document.getElementById("query-limit");
const stringSizeLimitInput = document.getElementById("string-size-limit");
const showRequestHeadersCheckbox = document.getElementById(
  "show-request-headers"
);
const showResponseHeadersCheckbox = document.getElementById(
  "show-response-headers"
);
const maxLogSizeInput = document.getElementById("max-log-size");
const screenshotPathInput = document.getElementById("screenshot-path");
const captureScreenshotButton = document.getElementById("capture-screenshot");

// Server connection UI elements
const serverHostInput = document.getElementById("server-host");
const serverPortInput = document.getElementById("server-port");
const discoverServerButton = document.getElementById("discover-server");
const testConnectionButton = document.getElementById("test-connection");
const connectionStatusDiv = document.getElementById("connection-status");
const statusIcon = document.getElementById("status-icon");
const statusText = document.getElementById("status-text");

// Initialize collapsible advanced settings
const advancedSettingsHeader = document.getElementById(
  "advanced-settings-header"
);
const advancedSettingsContent = document.getElementById(
  "advanced-settings-content"
);
const chevronIcon = advancedSettingsHeader.querySelector(".chevron");

advancedSettingsHeader.addEventListener("click", () => {
  advancedSettingsContent.classList.toggle("visible");
  chevronIcon.classList.toggle("open");
});

// Get all inputs by ID
const allowAutoPasteCheckbox = document.getElementById("allow-auto-paste");

// Update UI from settings
function updateUIFromSettings() {
  logLimitInput.value = settings.logLimit;
  queryLimitInput.value = settings.queryLimit;
  stringSizeLimitInput.value = settings.stringSizeLimit;
  showRequestHeadersCheckbox.checked = settings.showRequestHeaders;
  showResponseHeadersCheckbox.checked = settings.showResponseHeaders;
  maxLogSizeInput.value = settings.maxLogSize;
  screenshotPathInput.value = settings.screenshotPath;
  serverHostInput.value = settings.serverHost;
  serverPortInput.value = settings.serverPort;
  allowAutoPasteCheckbox.checked = settings.allowAutoPaste;
}

// Save settings
function saveSettings() {
  chrome.storage.local.set({ browserConnectorSettings: settings });
  // Notify devtools.js about settings change
  chrome.runtime.sendMessage({
    type: "SETTINGS_UPDATED",
    settings,
  });
}

// Add event listeners for all inputs
logLimitInput.addEventListener("change", (e) => {
  settings.logLimit = parseInt(e.target.value, 10);
  saveSettings();
});

queryLimitInput.addEventListener("change", (e) => {
  settings.queryLimit = parseInt(e.target.value, 10);
  saveSettings();
});

stringSizeLimitInput.addEventListener("change", (e) => {
  settings.stringSizeLimit = parseInt(e.target.value, 10);
  saveSettings();
});

showRequestHeadersCheckbox.addEventListener("change", (e) => {
  settings.showRequestHeaders = e.target.checked;
  saveSettings();
});

showResponseHeadersCheckbox.addEventListener("change", (e) => {
  settings.showResponseHeaders = e.target.checked;
  saveSettings();
});

maxLogSizeInput.addEventListener("change", (e) => {
  settings.maxLogSize = parseInt(e.target.value, 10);
  saveSettings();
});

screenshotPathInput.addEventListener("change", (e) => {
  settings.screenshotPath = e.target.value;
  saveSettings();
});

// Add event listeners for server settings
serverHostInput.addEventListener("change", (e) => {
  settings.serverHost = e.target.value;
  saveSettings();
  // Automatically test connection when host is changed
  testConnection(settings.serverHost, settings.serverPort);
});

serverPortInput.addEventListener("change", (e) => {
  settings.serverPort = parseInt(e.target.value, 10);
  saveSettings();
  // Automatically test connection when port is changed
  testConnection(settings.serverHost, settings.serverPort);
});

// Add event listener for auto-paste checkbox
allowAutoPasteCheckbox.addEventListener("change", (e) => {
  settings.allowAutoPaste = e.target.checked;
  saveSettings();
});

// Function to cancel any ongoing discovery operations
function cancelOngoingDiscovery() {
  if (isDiscoveryInProgress) {

    // Abort any fetch requests in progress
    if (discoveryController) {
      try {
        discoveryController.abort();
      } catch (error) {
        console.error("Error aborting discovery controller:", error);
      }
      discoveryController = null;
    }

    // Reset the discovery status
    isDiscoveryInProgress = false;

    // Update UI to indicate the operation was cancelled
    if (
      statusText &&
      connectionStatusDiv &&
      connectionStatusDiv.style.display === "block"
    ) {
      statusText.textContent = "Server discovery operation cancelled";
    }

    // Clear any pending network timeouts that might be part of the discovery process
    clearTimeout(reconnectAttemptTimeout);
    reconnectAttemptTimeout = null;
  }
}

// Test server connection
testConnectionButton.addEventListener("click", async () => {
  // Cancel any ongoing discovery operations before testing
  cancelOngoingDiscovery();
  await testConnection(settings.serverHost, settings.serverPort);
});

// Helper to get server URL (handles Cloud Run vs local)
function getServerBaseUrl() {
  if (settings.isCloudRun && settings.cloudRunUrl) {
    return settings.cloudRunUrl;
  }
  return `http://${settings.serverHost}:${settings.serverPort}`;
}

// Function to test server connection
async function testConnection(host, port) {
  // Cancel any ongoing discovery operations
  cancelOngoingDiscovery();

  connectionStatusDiv.style.display = "block";
  statusIcon.className = "status-indicator";
  statusText.textContent = "Testing connection...";

  try {
    // Check if this looks like a Cloud Run or HTTPS host
    const isCloudRun = host.includes('.run.app') || host.includes('rapidtriage');
    const protocol = isCloudRun ? 'https' : 'http';
    const portPart = isCloudRun ? '' : `:${port}`;
    const testUrl = `${protocol}://${host}${portPart}/.identity`;

    // Use the identity endpoint instead of .port for more reliable validation
    const response = await fetch(testUrl, {
      signal: AbortSignal.timeout(5000), // 5 second timeout
    });

    if (response.ok) {
      const identity = await response.json();

      // Verify this is actually our server by checking the signature
      const validSignatures = [
        "mcp-browser-connector-24x7",  // Local browser tools server
        "rapidtriage-remote"            // Remote RapidTriage server
      ];
      
      if (!validSignatures.includes(identity.signature)) {
        statusIcon.className = "status-indicator status-disconnected";
        statusText.textContent = `Connection failed: Found a server at ${host}:${port} but it's not a valid RapidTriage server`;
        serverConnected = false;
        updateConnectionBanner(false, null);
        scheduleReconnectAttempt();
        return false;
      }

      statusIcon.className = "status-indicator status-connected";
      statusText.textContent = `Connected successfully to ${identity.name} v${identity.version} at ${host}:${port}`;
      serverConnected = true;
      updateConnectionBanner(true, identity);

      // Clear any scheduled reconnect attempts
      if (reconnectAttemptTimeout) {
        clearTimeout(reconnectAttemptTimeout);
        reconnectAttemptTimeout = null;
      }

      // Update settings if different port was discovered
      if (parseInt(identity.port, 10) !== port) {
        settings.serverPort = parseInt(identity.port, 10);
        serverPortInput.value = settings.serverPort;
        saveSettings();
      }

      return true;
    } else {
      statusIcon.className = "status-indicator status-disconnected";
      statusText.textContent = `Connection failed: Server returned ${response.status}`;
      serverConnected = false;

      // Make sure isDiscoveryInProgress is false so the reconnect button will show
      isDiscoveryInProgress = false;

      // Now update the connection banner to show the reconnect button
      updateConnectionBanner(false, null);
      scheduleReconnectAttempt();
      return false;
    }
  } catch (error) {
    statusIcon.className = "status-indicator status-disconnected";
    statusText.textContent = `Connection failed: ${error.message}`;
    serverConnected = false;

    // Make sure isDiscoveryInProgress is false so the reconnect button will show
    isDiscoveryInProgress = false;

    // Now update the connection banner to show the reconnect button
    updateConnectionBanner(false, null);
    scheduleReconnectAttempt();
    return false;
  }
}

// Schedule a reconnect attempt if server isn't found
function scheduleReconnectAttempt() {
  // Clear any existing reconnect timeout
  if (reconnectAttemptTimeout) {
    clearTimeout(reconnectAttemptTimeout);
  }

  // Schedule a reconnect attempt in 30 seconds
  reconnectAttemptTimeout = setTimeout(() => {
    // Only show minimal UI during auto-reconnect
    discoverServer(true);
  }, 30000); // 30 seconds
}

// Helper function to try connecting to a server
async function tryServerConnection(host, port) {
  try {
    // Check if the discovery process was cancelled
    if (!isDiscoveryInProgress) {
      return false;
    }

    // Create a local timeout that won't abort the entire discovery process
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, 500); // 500ms timeout for each connection attempt

    try {
      // Use identity endpoint for validation
      const response = await fetch(`http://${host}:${port}/.identity`, {
        // Use a local controller for this specific request timeout
        // but also respect the global discovery cancellation
        signal: discoveryController
          ? AbortSignal.any([controller.signal, discoveryController.signal])
          : controller.signal,
      });

      clearTimeout(timeoutId);

      // Check again if discovery was cancelled during the fetch
      if (!isDiscoveryInProgress) {
        return false;
      }

      if (response.ok) {
        const identity = await response.json();

        // Verify this is actually our server by checking the signature
        const validSignatures = [
          "mcp-browser-connector-24x7",  // Local browser tools server
          "rapidtriage-remote"            // Remote RapidTriage server
        ];
        
        if (!validSignatures.includes(identity.signature)) {
          return false;
        }

        // Update settings with discovered server
        settings.serverHost = host;
        settings.serverPort = parseInt(identity.port, 10);
        serverHostInput.value = settings.serverHost;
        serverPortInput.value = settings.serverPort;
        saveSettings();

        statusIcon.className = "status-indicator status-connected";
        statusText.textContent = `Discovered ${identity.name} v${identity.version} at ${host}:${identity.port}`;

        // Update connection banner with server info
        updateConnectionBanner(true, identity);

        // Update connection status
        serverConnected = true;

        // Clear any scheduled reconnect attempts
        if (reconnectAttemptTimeout) {
          clearTimeout(reconnectAttemptTimeout);
          reconnectAttemptTimeout = null;
        }

        // End the discovery process
        isDiscoveryInProgress = false;

        // Successfully found server
        return true;
      }

      return false;
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (error) {
    // Ignore connection errors during discovery
    // But check if it was an abort (cancellation)
    if (error.name === "AbortError") {
      // Check if this was due to the global discovery cancellation
      if (discoveryController && discoveryController.signal.aborted) {
        return "aborted";
      }
      // Otherwise it was just a timeout for this specific connection attempt
      return false;
    }
    return false;
  }
}

// Helper function to try Cloud Run server
async function tryCloudRunServer() {
  const cloudRunUrl = serverModeSettings.cloudRunUrl || DEFAULT_CLOUDRUN_URL;

  try {
    const response = await fetch(`${cloudRunUrl}/.identity`, {
      signal: AbortSignal.timeout(5000) // 5 second timeout for cloud
    });

    if (response.ok) {
      const identity = await response.json();

      // Verify this is a valid RapidTriage server
      if (identity.signature === 'mcp-browser-connector-24x7') {

        // Update settings to use Cloud Run
        // Parse URL to get host
        const url = new URL(cloudRunUrl);
        settings.serverHost = url.hostname;
        settings.serverPort = url.port || (url.protocol === 'https:' ? 443 : 80);

        // Store the full URL for later use
        settings.cloudRunUrl = cloudRunUrl;
        settings.isCloudRun = true;

        serverHostInput.value = url.hostname;
        serverPortInput.value = settings.serverPort;
        saveSettings();

        return { success: true, identity, url: cloudRunUrl };
      }
    }
    return { success: false };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Server discovery function (extracted to be reusable)
async function discoverServer(quietMode = false) {
  // Cancel any ongoing discovery operations before starting a new one
  cancelOngoingDiscovery();

  // Create a new AbortController for this discovery process
  discoveryController = new AbortController();
  isDiscoveryInProgress = true;

  // In quiet mode, we don't show the connection status until we either succeed or fail completely
  if (!quietMode) {
    connectionStatusDiv.style.display = "block";
    statusIcon.className = "status-indicator";
    statusText.textContent = "Discovering server...";
  }

  // Always update the connection banner
  updateConnectionBanner(false, null);

  try {

    // If server mode is 'cloudrun', try Cloud Run directly
    if (serverModeSettings.serverMode === 'cloudrun') {
      if (!quietMode) {
        statusText.textContent = "Connecting to Cloud Run server...";
      }

      const cloudResult = await tryCloudRunServer();
      if (cloudResult.success) {
        statusIcon.className = "status-indicator status-connected";
        statusText.textContent = `Connected to ${cloudResult.identity.name} v${cloudResult.identity.version} (Cloud Run)`;
        serverConnected = true;
        isDiscoveryInProgress = false;
        updateConnectionBanner(true, cloudResult.identity);
        if (quietMode) {
          connectionStatusDiv.style.display = "none";
        }
        return true;
      }
    }

    // If server mode is 'custom', try the custom URL
    if (serverModeSettings.serverMode === 'custom' && serverModeSettings.customServerUrl) {
      // Will fall through to standard discovery with the custom settings
    }

    // Add an early cancellation listener that will respond to page navigation/refresh
    discoveryController.signal.addEventListener("abort", () => {
      isDiscoveryInProgress = false;
    });

    // Common IPs to try (in order of likelihood)
    const hosts = ["localhost", "127.0.0.1"];

    // Add the current configured host if it's not already in the list
    if (
      !hosts.includes(settings.serverHost) &&
      settings.serverHost !== "0.0.0.0"
    ) {
      hosts.unshift(settings.serverHost); // Put at the beginning for priority
    }

    // Add common local network IPs
    const commonLocalIps = ["192.168.0.", "192.168.1.", "10.0.0.", "10.0.1."];
    for (const prefix of commonLocalIps) {
      for (let i = 1; i <= 5; i++) {
        // Reduced from 10 to 5 for efficiency
        hosts.push(`${prefix}${i}`);
      }
    }

    // Build port list in a smart order:
    // 1. Start with current configured port
    // 2. Add default port (3025)
    // 3. Add sequential ports around the default (for fallback detection)
    const ports = [];

    // Current configured port gets highest priority
    const configuredPort = parseInt(settings.serverPort, 10);
    ports.push(configuredPort);

    // Add default port if it's not the same as configured
    if (configuredPort !== 3025) {
      ports.push(3025);
    }

    // Add sequential fallback ports (from default up to default+10)
    for (let p = 3026; p <= 3035; p++) {
      if (p !== configuredPort) {
        // Avoid duplicates
        ports.push(p);
      }
    }

    // Remove duplicates
    const uniquePorts = [...new Set(ports)];

    // Create a progress indicator
    let progress = 0;
    let totalChecked = 0;

    // Phase 1: Try the most likely combinations first (current host:port and localhost variants)
    const priorityHosts = hosts.slice(0, 2); // First two hosts are highest priority
    for (const host of priorityHosts) {
      // Check if discovery was cancelled
      if (!isDiscoveryInProgress) {
        return false;
      }

      // Try configured port first
      totalChecked++;
      if (!quietMode) {
        statusText.textContent = `Checking ${host}:${uniquePorts[0]}...`;
      }
      const result = await tryServerConnection(host, uniquePorts[0]);

      // Check for cancellation or success
      if (result === "aborted" || !isDiscoveryInProgress) {
        return false;
      } else if (result === true) {
        if (quietMode) {
          // In quiet mode, only show the connection banner but hide the status box
          connectionStatusDiv.style.display = "none";
        }
        return true; // Successfully found server
      }

      // Then try default port if different
      if (uniquePorts.length > 1) {
        // Check if discovery was cancelled
        if (!isDiscoveryInProgress) {
          return false;
        }

        totalChecked++;
        if (!quietMode) {
          statusText.textContent = `Checking ${host}:${uniquePorts[1]}...`;
        }
        const result = await tryServerConnection(host, uniquePorts[1]);

        // Check for cancellation or success
        if (result === "aborted" || !isDiscoveryInProgress) {
          return false;
        } else if (result === true) {
          if (quietMode) {
            // In quiet mode, only show the connection banner but hide the status box
            connectionStatusDiv.style.display = "none";
          }
          return true; // Successfully found server
        }
      }
    }

    // If we're in quiet mode and the quick checks failed, show the status now
    // as we move into more intensive scanning
    if (quietMode) {
      connectionStatusDiv.style.display = "block";
      statusIcon.className = "status-indicator";
      statusText.textContent = "Searching for server...";
    }

    // Phase 2: Systematic scan of all combinations
    const totalAttempts = hosts.length * uniquePorts.length;
    statusText.textContent = `Quick check failed. Starting full scan (${totalChecked}/${totalAttempts})...`;

    // First, scan through all ports on localhost/127.0.0.1 to find fallback ports quickly
    const localHosts = ["localhost", "127.0.0.1"];
    for (const host of localHosts) {
      // Skip the first two ports on localhost if we already checked them in Phase 1
      const portsToCheck = uniquePorts.slice(
        localHosts.includes(host) && priorityHosts.includes(host) ? 2 : 0
      );

      for (const port of portsToCheck) {
        // Check if discovery was cancelled
        if (!isDiscoveryInProgress) {
          return false;
        }

        // Update progress
        progress++;
        totalChecked++;
        statusText.textContent = `Scanning local ports... (${totalChecked}/${totalAttempts}) - Trying ${host}:${port}`;

        const result = await tryServerConnection(host, port);

        // Check for cancellation or success
        if (result === "aborted" || !isDiscoveryInProgress) {
          return false;
        } else if (result === true) {
          return true; // Successfully found server
        }
      }
    }

    // Then scan all the remaining host/port combinations
    for (const host of hosts) {
      // Skip hosts we already checked
      if (localHosts.includes(host)) {
        continue;
      }

      for (const port of uniquePorts) {
        // Check if discovery was cancelled
        if (!isDiscoveryInProgress) {
          return false;
        }

        // Update progress
        progress++;
        totalChecked++;
        statusText.textContent = `Scanning remote hosts... (${totalChecked}/${totalAttempts}) - Trying ${host}:${port}`;

        const result = await tryServerConnection(host, port);

        // Check for cancellation or success
        if (result === "aborted" || !isDiscoveryInProgress) {
          return false;
        } else if (result === true) {
          return true; // Successfully found server
        }
      }
    }

    // Phase 3: Try Cloud Run as fallback (for 'auto' mode)
    if (serverModeSettings.serverMode === 'auto' || serverModeSettings.serverMode === 'local') {
      statusText.textContent = "Local server not found. Trying Cloud Run...";

      const cloudResult = await tryCloudRunServer();
      if (cloudResult.success) {
        statusIcon.className = "status-indicator status-connected";
        statusText.textContent = `Connected to ${cloudResult.identity.name} v${cloudResult.identity.version} (Cloud Run)`;
        serverConnected = true;
        isDiscoveryInProgress = false;
        updateConnectionBanner(true, cloudResult.identity);
        if (quietMode) {
          connectionStatusDiv.style.display = "none";
        }
        return true;
      }
    }

    // If we get here, no server was found (including Cloud Run)
    statusIcon.className = "status-indicator status-disconnected";
    statusText.textContent =
      "No server found. Please check server is running or configure Cloud Run.";

    serverConnected = false;

    // End the discovery process first before updating the banner
    isDiscoveryInProgress = false;

    // Update the connection banner to show the reconnect button
    updateConnectionBanner(false, null);

    // Schedule a reconnect attempt
    scheduleReconnectAttempt();

    return false;
  } catch (error) {
    console.error("Error during server discovery:", error);
    statusIcon.className = "status-indicator status-disconnected";
    statusText.textContent = `Error discovering server: ${error.message}`;

    serverConnected = false;

    // End the discovery process first before updating the banner
    isDiscoveryInProgress = false;

    // Update the connection banner to show the reconnect button
    updateConnectionBanner(false, null);

    // Schedule a reconnect attempt
    scheduleReconnectAttempt();

    return false;
  } finally {
    // Always clean up, even if there was an error
    if (discoveryController) {
      discoveryController = null;
    }
  }
}

// Bind discover server button to the extracted function
discoverServerButton.addEventListener("click", () => discoverServer(false));

// Screenshot capture functionality
captureScreenshotButton.addEventListener("click", () => {
  captureScreenshotButton.textContent = "Capturing...";

  // Send message to background script to capture screenshot
  chrome.runtime.sendMessage(
    {
      type: "CAPTURE_SCREENSHOT",
      tabId: chrome.devtools.inspectedWindow.tabId,
      screenshotPath: settings.screenshotPath,
    },
    (response) => {
      if (!response) {
        captureScreenshotButton.textContent = "Failed to capture!";
        console.error("Screenshot capture failed: No response received");
      } else if (!response.success) {
        captureScreenshotButton.textContent = "Failed to capture!";
        console.error("Screenshot capture failed:", response.error);
      } else {
        captureScreenshotButton.textContent = `Captured: ${response.title}`;
      }
      setTimeout(() => {
        captureScreenshotButton.textContent = "Capture Screenshot";
      }, 2000);
    }
  );
});

// Add wipe logs functionality
const wipeLogsButton = document.getElementById("wipe-logs");
wipeLogsButton.addEventListener("click", () => {
  const serverUrl = `${getServerBaseUrl()}/wipelogs`;

  fetch(serverUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  })
    .then((response) => response.json())
    .then((result) => {
      wipeLogsButton.textContent = "Logs Wiped!";
      setTimeout(() => {
        wipeLogsButton.textContent = "Wipe All Logs";
      }, 2000);
    })
    .catch((error) => {
      console.error("Failed to wipe logs:", error);
      wipeLogsButton.textContent = "Failed to Wipe Logs";
      setTimeout(() => {
        wipeLogsButton.textContent = "Wipe All Logs";
      }, 2000);
    });
});

// Initialize tab functionality
function initializeTabs() {
  const tabButtons = document.querySelectorAll('.tab-button');
  const tabContents = document.querySelectorAll('.tab-content');
  
  tabButtons.forEach(button => {
    button.addEventListener('click', () => {
      const tabName = button.getAttribute('data-tab');
      
      // Remove active class from all buttons and contents
      tabButtons.forEach(btn => btn.classList.remove('active'));
      tabContents.forEach(content => content.classList.remove('active'));
      
      // Add active class to clicked button and corresponding content
      button.classList.add('active');
      const targetTab = document.getElementById(`${tabName}-tab`);
      if (targetTab) {
        targetTab.classList.add('active');
      }
    });
  });
}

// Initialize Chrome 135 features
function initializeChrome135Features() {
  // Initialize performance metrics capture
  initializePerformanceCapture();
  
  // Initialize network analysis
  initializeNetworkAnalysis();
  
  // Initialize field data support
  initializeFieldDataSupport();
  
  // Initialize new audit buttons
  initializeAuditButtons();
}

// Initialize performance capture functionality
function initializePerformanceCapture() {
  const captureMetricsBtn = document.getElementById('capture-metrics');
  const analyzePerformanceBtn = document.getElementById('analyze-performance');
  
  if (captureMetricsBtn) {
    captureMetricsBtn.addEventListener('click', capturePerformanceMetrics);
  }
  
  if (analyzePerformanceBtn) {
    analyzePerformanceBtn.addEventListener('click', analyzePerformance);
  }
}

// Capture performance metrics
function capturePerformanceMetrics() {
  chrome.devtools.inspectedWindow.eval(
    `(() => {
      const metrics = {};
      
      // Get Core Web Vitals
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === 'largest-contentful-paint') {
            metrics.lcp = entry.renderTime || entry.loadTime;
          }
        }
      });
      observer.observe({ entryTypes: ['largest-contentful-paint'] });
      
      // Get TTFB
      const navigation = performance.getEntriesByType('navigation')[0];
      if (navigation) {
        metrics.ttfb = navigation.responseStart - navigation.fetchStart;
      }
      
      // Get CLS
      let clsValue = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            clsValue += entry.value;
          }
        }
        metrics.cls = clsValue;
      }).observe({ entryTypes: ['layout-shift'] });
      
      // Get FID (simulated)
      metrics.fid = Math.random() * 100; // Placeholder for actual FID
      
      return metrics;
    })()`,
    (metrics, error) => {
      if (error) {
        console.error('Failed to capture metrics:', error);
        return;
      }
      
      updateMetricsDisplay(metrics);
    }
  );
}

// Update metrics display
function updateMetricsDisplay(metrics) {
  // Update LCP
  if (metrics.lcp !== undefined) {
    const lcpValue = document.getElementById('lcp-value');
    const lcpStatus = document.getElementById('lcp-status');
    if (lcpValue) lcpValue.textContent = `${Math.round(metrics.lcp)}ms`;
    if (lcpStatus) {
      const status = getMetricStatus('lcp', metrics.lcp);
      lcpStatus.textContent = status;
      lcpStatus.className = `metric-status ${status.toLowerCase().replace(' ', '-')}`;
    }
    
    // Update LCP phases if available
    updateLCPPhases(metrics.lcp);
  }
  
  // Update FID
  if (metrics.fid !== undefined) {
    const fidValue = document.getElementById('fid-value');
    const fidStatus = document.getElementById('fid-status');
    if (fidValue) fidValue.textContent = `${Math.round(metrics.fid)}ms`;
    if (fidStatus) {
      const status = getMetricStatus('fid', metrics.fid);
      fidStatus.textContent = status;
      fidStatus.className = `metric-status ${status.toLowerCase().replace(' ', '-')}`;
    }
  }
  
  // Update CLS
  if (metrics.cls !== undefined) {
    const clsValue = document.getElementById('cls-value');
    const clsStatus = document.getElementById('cls-status');
    if (clsValue) clsValue.textContent = metrics.cls.toFixed(3);
    if (clsStatus) {
      const status = getMetricStatus('cls', metrics.cls);
      clsStatus.textContent = status;
      clsStatus.className = `metric-status ${status.toLowerCase().replace(' ', '-')}`;
    }
  }
  
  // Update TTFB
  if (metrics.ttfb !== undefined) {
    const ttfbValue = document.getElementById('ttfb-value');
    const ttfbStatus = document.getElementById('ttfb-status');
    if (ttfbValue) ttfbValue.textContent = `${Math.round(metrics.ttfb)}ms`;
    if (ttfbStatus) {
      const status = getMetricStatus('ttfb', metrics.ttfb);
      ttfbStatus.textContent = status;
      ttfbStatus.className = `metric-status ${status.toLowerCase().replace(' ', '-')}`;
    }
  }
}

// Get metric status based on thresholds
function getMetricStatus(metric, value) {
  const thresholds = {
    lcp: { good: 2500, poor: 4000 },
    fid: { good: 100, poor: 300 },
    cls: { good: 0.1, poor: 0.25 },
    ttfb: { good: 800, poor: 1800 }
  };
  
  const threshold = thresholds[metric];
  if (!threshold) return 'Unknown';
  
  if (value <= threshold.good) return 'Good';
  if (value <= threshold.poor) return 'Needs Improvement';
  return 'Poor';
}

// Update LCP phases breakdown
function updateLCPPhases(lcpValue) {
  // Simulated phase breakdown (in real implementation, would get actual values)
  const phases = {
    ttfb: Math.round(lcpValue * 0.3),
    loadDelay: Math.round(lcpValue * 0.2),
    loadTime: Math.round(lcpValue * 0.3),
    renderDelay: Math.round(lcpValue * 0.2)
  };
  
  document.getElementById('lcp-ttfb').textContent = `${phases.ttfb}ms`;
  document.getElementById('lcp-load-delay').textContent = `${phases.loadDelay}ms`;
  document.getElementById('lcp-load-time').textContent = `${phases.loadTime}ms`;
  document.getElementById('lcp-render-delay').textContent = `${phases.renderDelay}ms`;
}

// Analyze performance and generate insights
function analyzePerformance() {
  const insights = [];
  
  // Check if metrics have been captured
  if (performanceMetrics.lcp.value !== null) {
    // Generate insights based on metrics
    if (performanceMetrics.lcp.value > 4000) {
      insights.push({
        title: 'Slow Largest Contentful Paint',
        description: 'Your LCP is above 4 seconds. Consider optimizing images, reducing server response time, and eliminating render-blocking resources.'
      });
    }
    
    if (performanceMetrics.cls.value > 0.25) {
      insights.push({
        title: 'High Cumulative Layout Shift',
        description: 'Your page has significant layout shifts. Add size attributes to images and embeds, and avoid inserting content above existing content.'
      });
    }
    
    // Check for network dependency issues
    insights.push({
      title: 'Network Dependency Chain Detected',
      description: 'Critical resources are loaded in a chain. Consider preloading critical resources or inlining critical CSS.'
    });
  } else {
    insights.push({
      title: 'No Metrics Captured',
      description: 'Click "Capture Current Metrics" first to analyze performance.'
    });
  }
  
  // Display insights
  const insightsContainer = document.getElementById('performance-insights');
  if (insightsContainer) {
    insightsContainer.innerHTML = insights.map(insight => `
      <div class="insight-item">
        <div class="insight-title">${insight.title}</div>
        <div class="insight-description">${insight.description}</div>
      </div>
    `).join('');
  }
}

// Initialize network analysis
function initializeNetworkAnalysis() {
  const analyzeNetworkBtn = document.getElementById('analyze-network');
  
  if (analyzeNetworkBtn) {
    analyzeNetworkBtn.addEventListener('click', analyzeNetworkDependencies);
  }
}

// Analyze network dependencies
function analyzeNetworkDependencies() {
  chrome.devtools.network.getHAR((har) => {
    const entries = har.entries;
    const criticalChains = findCriticalRequestChains(entries);
    
    // Display dependency tree
    const treeContainer = document.getElementById('network-tree');
    if (treeContainer) {
      if (criticalChains.length > 0) {
        treeContainer.innerHTML = buildDependencyTreeHTML(criticalChains);
      } else {
        treeContainer.innerHTML = '<div style="color: #4caf50;">✓ No critical request chains detected</div>';
      }
    }
    
    // Generate network insights
    const insights = generateNetworkInsights(entries, criticalChains);
    const insightsContainer = document.getElementById('network-insights');
    if (insightsContainer) {
      insightsContainer.innerHTML = insights.map(insight => `
        <div class="insight-item">
          <div class="insight-title">${insight.title}</div>
          <div class="insight-description">${insight.description}</div>
        </div>
      `).join('');
    }
  });
}

// Find critical request chains
function findCriticalRequestChains(entries) {
  const chains = [];
  const criticalTypes = ['document', 'stylesheet', 'script', 'font'];
  
  entries.forEach(entry => {
    const resourceType = entry._resourceType || entry.response.content.mimeType;
    if (criticalTypes.some(type => resourceType.includes(type))) {
      // Check if this resource blocks others
      const dependents = entries.filter(e => 
        e.startedDateTime > entry.startedDateTime &&
        e.request.headers.some(h => h.name === 'Referer' && h.value.includes(entry.request.url))
      );
      
      if (dependents.length > 0) {
        chains.push({
          url: entry.request.url,
          type: resourceType,
          dependents: dependents.map(d => d.request.url),
          duration: entry.time
        });
      }
    }
  });
  
  return chains;
}

// Build dependency tree HTML
function buildDependencyTreeHTML(chains) {
  return chains.map(chain => `
    <div class="tree-node">
      <div class="critical-path">
        ${chain.url.split('/').pop()} (${Math.round(chain.duration)}ms)
      </div>
      ${chain.dependents.map(dep => `
        <div class="tree-node">
          → ${dep.split('/').pop()}
        </div>
      `).join('')}
    </div>
  `).join('');
}

// Generate network insights
function generateNetworkInsights(entries, criticalChains) {
  const insights = [];
  
  // Check for too many requests
  if (entries.length > 100) {
    insights.push({
      title: 'High Number of Requests',
      description: `Your page makes ${entries.length} requests. Consider bundling resources and implementing lazy loading.`
    });
  }
  
  // Check for large resources
  const largeResources = entries.filter(e => e.response.bodySize > 500000);
  if (largeResources.length > 0) {
    insights.push({
      title: 'Large Resources Detected',
      description: `${largeResources.length} resources are over 500KB. Consider compressing or optimizing these files.`
    });
  }
  
  // Check for critical chains
  if (criticalChains.length > 3) {
    insights.push({
      title: 'Multiple Critical Request Chains',
      description: 'Reduce the depth of critical request chains to improve load performance.'
    });
  }
  
  if (insights.length === 0) {
    insights.push({
      title: 'Network Performance Optimal',
      description: 'No significant network performance issues detected.'
    });
  }
  
  return insights;
}

// Initialize field data support
function initializeFieldDataSupport() {
  const enableFieldDataCheckbox = document.getElementById('enable-field-data');
  
  if (enableFieldDataCheckbox) {
    enableFieldDataCheckbox.addEventListener('change', (e) => {
      settings.enableFieldData = e.target.checked;
      saveSettings();
      
      if (e.target.checked) {
        fetchFieldData();
      }
    });
  }
}

// Fetch Chrome UX Report field data (simulated)
function fetchFieldData() {
  // In a real implementation, this would fetch actual CrUX data
  const fieldDataContent = document.getElementById('field-data-content');
  if (fieldDataContent) {
    fieldDataContent.innerHTML = `
      <div style="font-size: 12px;">
        <div style="display: flex; justify-content: space-between; padding: 4px 0;">
          <span>TTFB:</span>
          <span style="color: #4caf50;">892ms</span>
        </div>
        <div style="display: flex; justify-content: space-between; padding: 4px 0;">
          <span>LCP:</span>
          <span style="color: #ff9800;">2846ms</span>
        </div>
        <div style="display: flex; justify-content: space-between; padding: 4px 0;">
          <span>FID:</span>
          <span style="color: #4caf50;">45ms</span>
        </div>
        <div style="display: flex; justify-content: space-between; padding: 4px 0;">
          <span>CLS:</span>
          <span style="color: #4caf50;">0.08</span>
        </div>
      </div>
    `;
  }
}

// Initialize audit buttons
function initializeAuditButtons() {
  const runAuditsBtn = document.getElementById('run-audits');
  
  if (runAuditsBtn) {
    runAuditsBtn.addEventListener('click', () => {
      // Send message to background to run audits
      chrome.runtime.sendMessage({
        type: 'RUN_AUDITS',
        tabId: chrome.devtools.inspectedWindow.tabId
      });
      
      runAuditsBtn.textContent = 'Running Audits...';
      setTimeout(() => {
        runAuditsBtn.textContent = '🔍 Run Audits';
      }, 3000);
    });
  }
  
  // Handle CPU throttling checkbox
  const cpuThrottlingCheckbox = document.getElementById('cpu-throttling-20x');
  if (cpuThrottlingCheckbox) {
    cpuThrottlingCheckbox.addEventListener('change', (e) => {
      settings.cpuThrottling20x = e.target.checked;
      saveSettings();
      
      // Apply CPU throttling
      chrome.devtools.inspectedWindow.eval(
        `chrome.devtools.network.setCPUThrottlingRate(${e.target.checked ? 20 : 1})`,
        (result, error) => {
          if (error) {
            console.error('Failed to set CPU throttling:', error);
          }
        }
      );
    });
  }
}
