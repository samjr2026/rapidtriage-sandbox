// BUG INJECTED: RTM-TEST-004 — CORS preflight failure
// File: functions/src/http/api/index.ts
import * as cors from 'cors';
// BUG: hardcoded single origin, no OPTIONS handler, no Allow-Headers
const corsOptions = {
  origin: 'https://rapidtriage.me', // BUG: blocks all other origins including staging
  methods: ['GET', 'POST'], // BUG: missing PUT, DELETE, OPTIONS
  // BUG: missing allowedHeaders — preflight fails for Authorization header
};
export const api = functions.https.onRequest((req, res) => {
  cors(corsOptions)(req, res, () => handler(req, res));
});
