import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import {
  connectFirestoreEmulator,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";

const env = import.meta.env;
export const emulateurs = env.VITE_EMULATEURS === "1";

export const configuration = {
  apiKey: env.VITE_FIREBASE_API_KEY || "demo",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID || "demo-fgo",
  appId: env.VITE_FIREBASE_APP_ID || undefined,
};

const application = initializeApp(configuration);

export const auth = getAuth(application);
// Langue des e-mails de mot de passe.
auth.languageCode = "fr";
export const db = initializeFirestore(application, {
  localCache:
    typeof indexedDB === "undefined"
      ? memoryLocalCache()
      : persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

if (emulateurs) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
