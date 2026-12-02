import { getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const firebaseProjectId = firebaseConfig.projectId;
export const firebaseAuthProvidersConsoleUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

/**
 * Provisions a new Firebase Auth Email/Password user using an isolated secondary
 * Firebase App instance so the currently signed-in System Admin never loses their session.
 */
export async function provisionStaffAuthAccount(
  email: string,
  password: string,
  displayName?: string
): Promise<string> {
  const secondaryName = 'KartonStaffProvisioner';
  const existing = getApps().find((a) => a.name === secondaryName);
  const secondaryApp = existing || initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);

  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    if (displayName) {
      await updateProfile(cred.user, { displayName: displayName.slice(0, 120) }).catch(() => {
        // optional display name sync
      });
    }
    return cred.user.uid;
  } finally {
    await signOut(secondaryAuth).catch(() => {
      // ignore cleanup error
    });
  }
}

export async function testFirestoreConnection(): Promise<'online' | 'offline'> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return 'online';
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return 'offline';
    }
    // Permission denied from default-deny rule confirms live network reachability to Firestore.
    return 'online';
  }
}
