import { initializeApp } from "firebase/app";
import { settings } from "../firebase";

if (!settings) throw new Error("Account services are disabled.");
export const app = initializeApp(settings);
