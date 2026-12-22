// src/firebase.js
import { initializeApp } from "firebase/app";
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);

// Same persistence as getAuth(), minus the popup/redirect code: sign-in is email and password only.
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
});

// Firestore is the largest dependency, so it is downloaded only when data is first needed.
let firestorePromise;
export const loadFirestore = () => {
  firestorePromise ??= import("firebase/firestore")
    .then(({ getFirestore, doc, getDoc, getDocFromServer, onSnapshot, setDoc, updateDoc, runTransaction, serverTimestamp, arrayUnion, arrayRemove }) => ({
      db: getFirestore(app),
      doc,
      getDoc,
      getDocFromServer,
      onSnapshot,
      setDoc,
      updateDoc,
      runTransaction,
      serverTimestamp,
      arrayUnion,
      arrayRemove,
    }))
    .catch((error) => {
      firestorePromise = undefined;
      throw error;
    });
  return firestorePromise;
};
