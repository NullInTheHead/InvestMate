import {
  connectAuthEmulator,
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  updateProfile,
  signOut,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";
import { app } from "./app";
import { emulator } from "../firebase";

const auth = getAuth(app);
if (emulator)
  connectAuthEmulator(auth, "http://127.0.0.1:9198", { disableWarnings: true });

export const subscribe = (next, fail) => onAuthStateChanged(auth, next, fail);
export const login = (email, password) =>
  signInWithEmailAndPassword(auth, email, password);
export const create = (email, password) =>
  createUserWithEmailAndPassword(auth, email, password);
export const logout = () => signOut(auth);
export const rename = (user, name) =>
  updateProfile(user, { displayName: name.trim() });

export async function changePassword(user, previous, password) {
  const credential = EmailAuthProvider.credential(user.email, previous);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, password);
}
