import * as functions from 'firebase-functions';
import { logger } from 'firebase-functions';
import * as admin from 'firebase-admin';

/**
 * Auth Cloud Function — handles /auth/* routes
 * Routes via firebase.json rewrite: /auth/** → CF "auth"
 */
export const auth = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') { res.status(204).send(''); return; }

  const path = req.path;
  const method = req.method;

  // POST /auth/token — exchange Firebase idToken for session accessToken
  if (path === '/token' && method === 'POST') {
    const { idToken } = req.body || {};

    if (!idToken) {
      res.status(400).json({ success: false, error: 'idToken is required' });
      return;
    }

    try {
      const decoded = await admin.auth().verifyIdToken(idToken);

      // Get or create user record in Firestore
      const userRef = admin.firestore().collection('users').doc(decoded.uid);
      const userSnap = await userRef.get();

      const now = new Date().toISOString();
      const userData = userSnap.exists ? userSnap.data() : null;

      if (!userSnap.exists) {
        await userRef.set({
          uid: decoded.uid,
          email: decoded.email || '',
          displayName: decoded.name || decoded.email?.split('@')[0] || 'User',
          photoURL: decoded.picture || '',
          plan: 'free',
          createdAt: now,
          updatedAt: now,
        });
      } else {
        await userRef.update({ updatedAt: now, lastLoginAt: now });
      }

      // Return the idToken itself as the accessToken (Firebase verifies it on each request)
      res.status(200).json({
        success: true,
        data: {
          accessToken: idToken,
          user: {
            uid: decoded.uid,
            email: decoded.email || '',
            displayName: decoded.name || userData?.displayName || '',
            plan: userData?.plan || 'free',
          },
        },
      });
    } catch (err: any) {
      logger.error('Auth token exchange error', { error: err?.message });
      res.status(401).json({ success: false, error: 'Invalid or expired token' });
    }
    return;
  }

  // POST /auth/login — email+password via Firebase Auth REST (for non-SDK clients)
  if (path === '/login' && method === 'POST') {
    const { email, password } = req.body || {};
    if (!email || !password) {
      res.status(400).json({ success: false, error: 'email and password are required' });
      return;
    }

    try {
      const user = await admin.auth().getUserByEmail(email);
      // Sign-in verification is done client-side via Firebase SDK
      // This endpoint just confirms the account exists and returns user info
      res.status(200).json({
        success: true,
        instructions: 'Use Firebase SDK signInWithEmailAndPassword on the client',
        data: {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || '',
        },
      });
    } catch (err: any) {
      res.status(401).json({ success: false, error: 'Invalid credentials' });
    }
    return;
  }

  // GET /auth/me — get current user profile
  if (path === '/me' && method === 'GET') {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';

    if (!token) {
      res.status(401).json({ success: false, error: 'Authorization header required' });
      return;
    }

    try {
      const decoded = await admin.auth().verifyIdToken(token);
      const userSnap = await admin.firestore().collection('users').doc(decoded.uid).get();
      const userData = userSnap.data() || {};

      res.status(200).json({
        success: true,
        data: {
          uid: decoded.uid,
          email: decoded.email,
          displayName: decoded.name || userData.displayName || '',
          plan: userData.plan || 'free',
          createdAt: userData.createdAt || '',
        },
      });
    } catch (err: any) {
      res.status(401).json({ success: false, error: 'Invalid or expired token' });
    }
    return;
  }

  res.status(404).json({ success: false, error: 'Auth endpoint not found', path });
});
