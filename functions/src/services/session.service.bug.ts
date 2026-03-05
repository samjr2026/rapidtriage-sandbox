// BUG INJECTED: RTM-TEST-001 — TypeError: Cannot read properties of null
// File: functions/src/services/session.service.ts (line 47)
export async function getUserSession(userId: string): Promise<any> {
  const snapshot = await db.collection('sessions').where('userId', '==', userId).get();
  // BUG: no null check — crashes when snapshot.docs is empty and first() returns undefined
  const sessionDoc = snapshot.docs[0];
  const data = sessionDoc.data(); // TypeError when sessionDoc is undefined
  return {
    id: sessionDoc.id,
    ...data,
    user: data.user.profile.name, // nested null crash
  };
}
