/**
 * RapidTriage Extension Configuration
 * 
 * The server URL is resolved in this priority order:
 *   1. User-saved setting in chrome.storage.sync (set via Options page)
 *   2. RAPIDTRIAGE_SERVER_URL build-time constant (injected at build/package time)
 *   3. Hardcoded production Cloud Run URL (last-resort fallback)
 * 
 * To override for development: open Options page → set Server Mode → Custom URL
 */

// Build-time injectable — replace at package time via sed or build script
// Do NOT change this constant name; the build script targets it.
const RAPIDTRIAGE_SERVER_URL = 'https://api.rapidtriage.me';

const RAPIDTRIAGE_CONFIG = {
  // Resolved server URL — respects build-time injection
  get defaultServerUrl() {
    const injected = RAPIDTRIAGE_SERVER_URL;
    // If placeholder wasn't replaced at build time, use production URL
    if (!injected || injected === 'https://api.rapidtriage.me') {
      return 'https://api.rapidtriage.me';
    }
    return injected;
  },

  // Feature flags
  localPort: '3025',
  healthEndpoint: '/.identity',
  connectionTimeout: 5000,
  requestTimeout: 15000,
};
