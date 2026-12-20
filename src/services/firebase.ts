import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';

export const FIREBASE_CONFIG = {
  projectId: 'arched-tome-cq7xb',
  appId: '1:173511172316:web:77a98c8a83a96744d31419',
  apiKey: 'AIzaSyDjkEOv-tBYJuIpAov6UJLuHdY7aOklyNo',
  authDomain: 'arched-tome-cq7xb.firebaseapp.com',
  firestoreDatabaseId: 'ai-studio-1b0db3c8-04c8-469c-9b45-b201f49c66c5',
  storageBucket: 'arched-tome-cq7xb.firebasestorage.app',
  messagingSenderId: '173511172316',
  measurementId: '',
  oAuthClientId: '173511172316-j3u4lpffi7ia0jq1tegjpt3mrva9s9fc.apps.googleusercontent.com',
  recaptchaSiteKey: '',
};

export const firebaseApp = initializeApp(FIREBASE_CONFIG);
export const db = getFirestore(firebaseApp, FIREBASE_CONFIG.firestoreDatabaseId);
export const auth = getAuth(firebaseApp);

export enum FirestoreOperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleFirestoreError(
  error: unknown,
  operationType: FirestoreOperationType,
  path: string
): never {
  const payload = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(payload));
  throw new Error(JSON.stringify(payload));
}

export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (err) {
    if (err instanceof Error && err.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
