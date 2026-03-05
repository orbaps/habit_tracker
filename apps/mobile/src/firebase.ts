import Constants from 'expo-constants';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

const extra = Constants.expoConfig?.extra ?? {};

const firebaseConfig = {
  apiKey: extra.firebaseApiKey,
  authDomain: extra.firebaseAuthDomain,
  projectId: extra.firebaseProjectId,
  appId: extra.firebaseAppId
};

let initialized = false;

export function firebaseReady() {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  );
}

export function getFirebaseAuth() {
  if (!firebaseReady()) {
    throw new Error('Firebase not configured in app.json extra fields.');
  }
  if (!initialized && getApps().length === 0) {
    initializeApp(firebaseConfig);
    initialized = true;
  }
  return getAuth();
}

export { GoogleAuthProvider };
