import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import { getAuth, Auth } from "firebase/auth";
import { getFirestore, Firestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyD8g4zXvgOJ6pTlRP-i4ywKZh9OeU7pP1E",
  authDomain: "summer-5d7bb.firebaseapp.com",
  projectId: "summer-5d7bb",
  storageBucket: "summer-5d7bb.firebasestorage.app",
  messagingSenderId: "287548518252",
  appId: "1:287548518252:web:56d9494ae8d47ff485cd49",
  measurementId: "G-NG36LHB0LB",
};

const app: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Secondary app used by admin to create student accounts without
// hijacking their own session. createUserWithEmailAndPassword on the
// primary auth would sign the admin out.
const secondaryApp: FirebaseApp = getApps().find((a) => a.name === "Secondary")
  ? getApp("Secondary")
  : initializeApp(firebaseConfig, "Secondary");

export const auth: Auth = getAuth(app);
export const secondaryAuth: Auth = getAuth(secondaryApp);
export const db: Firestore = getFirestore(app);

export const STUDENT_EMAIL_DOMAIN = "summer.local";

export const regToEmail = (regNumber: string): string =>
  `${regNumber.trim().toLowerCase()}@${STUDENT_EMAIL_DOMAIN}`;

export const isStudentEmail = (email: string): boolean =>
  email.endsWith(`@${STUDENT_EMAIL_DOMAIN}`);

export const emailToReg = (email: string): string =>
  email.replace(`@${STUDENT_EMAIL_DOMAIN}`, "").toUpperCase();
