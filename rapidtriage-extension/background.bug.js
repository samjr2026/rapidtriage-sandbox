// BUG INJECTED: RTM-TEST-002 — 401 Auth Loop
// File: rapidtriage-extension/background.js (line 89)
async function makeApiRequest(endpoint, data) {
  const token = localStorage.getItem('rtm_token'); // BUG: no refresh on 401
  const response = await fetch(`https://rapidtriage.me${endpoint}`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(data)
  });
  // BUG: missing refresh logic — returns 401 forever after token expires
  if (!response.ok) throw new Error(`API error ${response.status}`);
  return response.json();
}
