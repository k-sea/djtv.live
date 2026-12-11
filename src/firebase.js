import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";

// Public web config for the existing project dvsdjtv-f5e0d.
export const firebaseConfig = {
  apiKey: "AIzaSyA5jMxn7AUGlavryi3cFghqd4QEBYNLsR8",
  authDomain: "dvsdjtv-f5e0d.firebaseapp.com",
  projectId: "dvsdjtv-f5e0d",
  storageBucket: "dvsdjtv-f5e0d.firebasestorage.app",
  messagingSenderId: "189912529959",
  appId: "1:189912529959:web:02977ce75acfcb22742202",
  measurementId: "G-500CH1KY3B"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// Localhost is the Vite server talking to the real project. The emulators
// are opt-in so a closed emulator port does not swallow auth and Firestore.
if (import.meta.env.VITE_USE_FIREBASE_EMULATORS === "true") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

export function startAnalytics() {
  return isSupported()
    .then((supported) => {
      if (supported) {
        getAnalytics(app);
      }
    })
    .catch(() => {});
}
