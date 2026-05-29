"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  User,
  AuthError,
} from "firebase/auth";
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db, regToEmail } from "./firebase";
import { ADMIN_EMAIL, UserProfile, roleOf, Role } from "./types";

type AuthState = {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  role: Role;
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const snap = await getDoc(doc(db, "users", u.uid));
        if (snap.exists()) {
          const data = snap.data() as Omit<UserProfile, "uid">;
          // Backfill role for legacy docs (old isAdmin boolean)
          const inferredRole = roleOf({ ...data, email: u.email ?? data.email });
          if (!data.role) {
            await setDoc(
              doc(db, "users", u.uid),
              { role: inferredRole },
              { merge: true }
            );
          }
          setProfile({
            uid: u.uid,
            ...data,
            role: inferredRole,
          });
        } else if (u.email === ADMIN_EMAIL) {
          // Auto-provision superadmin
          const adminProfile: Omit<UserProfile, "uid"> = {
            regNumber: null,
            name: "Admin",
            email: u.email,
            role: "superadmin",
            isAdmin: true,
            createdAt: Date.now(),
          };
          await setDoc(doc(db, "users", u.uid), {
            ...adminProfile,
            createdAt: serverTimestamp(),
          });
          setProfile({ uid: u.uid, ...adminProfile });
        } else {
          setProfile(null);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const signIn = async (identifier: string, password: string) => {
    const id = identifier.trim();
    const email = id.includes("@") ? id.toLowerCase() : regToEmail(id);

    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      const code = (err as AuthError).code;
      if (
        email === ADMIN_EMAIL &&
        (code === "auth/user-not-found" || code === "auth/invalid-credential")
      ) {
        try {
          await createUserWithEmailAndPassword(auth, email, password);
          return;
        } catch (createErr) {
          const createCode = (createErr as AuthError).code;
          if (createCode === "auth/email-already-in-use") throw err;
          throw createErr;
        }
      }
      throw err;
    }
  };

  const signOut = async () => {
    await fbSignOut(auth);
  };

  const role = profile?.role ?? "student";

  return (
    <AuthContext.Provider value={{ user, profile, loading, role, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
