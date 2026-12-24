import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { app } from "./app";
import { emulator } from "../firebase";
import * as repository from "../domain/repository.mjs";

const db = getFirestore(app);
if (emulator) connectFirestoreEmulator(db, "127.0.0.1", 8182);

// Scope the API once per authenticated session. A sign-out replaces this
// object and the provider below it, including the old user's live listeners.
export function forUser(uid) {
  return {
    loadName: () => repository.loadName(db, uid),
    saveName: (name) => repository.saveName(db, uid, name),
    feedback: (message) => repository.saveFeedback(db, uid, message),
    watch: (next, fail) => repository.watchBook(db, uid, next, fail),
    trade: (trade) => repository.recordTrade(db, uid, trade),
    alert: (alert, remove) => repository.saveAlert(db, uid, alert, remove),
  };
}
