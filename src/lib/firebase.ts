import { initializeApp, getApps } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();

/** false når Firebase-nøklene mangler (f.eks. i Vercel-forhåndsvisninger uten miljøvariabler). */
export const firebaseKonfigurert = !!apiKey;

if (!firebaseKonfigurert && typeof window !== "undefined") {
  console.warn("[ByggNexus] NEXT_PUBLIC_FIREBASE_API_KEY mangler – innlogging og skylagring er slått av.");
}

const firebaseConfig = {
  // Plassholder lar bygget og sidene fungere uten nøkler; innlogging stoppes i innlogging.ts
  apiKey: apiKey || "mangler-firebase-nokkel",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim(),
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim(),
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim(),
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim(),
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim(),
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID?.trim(),
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
