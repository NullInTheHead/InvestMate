import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

export const emulator = import.meta.env.REACT_APP_USE_EMULATORS === "true";
const local = ["127.0.0.1", "localhost"].includes(window.location.hostname);
const settings = emulator
  ? {
      projectId: "demo-investmate",
      appId: "1:1234567890:web:demo-investmate",
      apiKey: "demo-only",
      authDomain: "localhost",
    }
  : {
      apiKey: import.meta.env.REACT_APP_FIREBASE_API_KEY,
      projectId: import.meta.env.REACT_APP_FIREBASE_PROJECT_ID,
      authDomain: import.meta.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
      appId: import.meta.env.REACT_APP_FIREBASE_APP_ID,
    };

const configured =
  Object.values(settings).every(Boolean) &&
  import.meta.env.REACT_APP_DEMO_ONLY !== "true" &&
  (emulator
    ? local
    : import.meta.env.REACT_APP_FIRESTORE_RULES_PROJECT === settings.projectId);

const app = configured ? initializeApp(settings) : null;
export const auth = app && getAuth(app);
export const db = app && getFirestore(app);

if (app && emulator) {
  connectAuthEmulator(auth, "http://127.0.0.1:9198", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8182);
}
