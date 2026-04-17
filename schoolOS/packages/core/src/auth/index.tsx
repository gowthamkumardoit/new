"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  sendPasswordResetEmail,
} from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb } from "../firebase";
import { SchoolOSEvents } from "../events";
import type { SchoolOSUser, UserRole } from "../types";

interface SignUpParams {
  email: string;
  password: string;
  displayName: string;
  role: UserRole;
  schoolId: string;
}

interface AuthContextValue {
  user: SchoolOSUser | null;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signUp: (params: SignUpParams) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// ── Helper: fetch user doc from Firestore and build SchoolOSUser ──
async function fetchUserDoc(fbUser: any): Promise<SchoolOSUser | null> {
  try {
    const db = getFirebaseDb();
    const snap = await getDoc(doc(db, "users", fbUser.uid));
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: fbUser.uid,
        email: fbUser.email ?? "",
        displayName: fbUser.displayName || data.displayName || "",
        photoURL: fbUser.photoURL || data.photoURL,
        role: data.role,
        schoolId: data.schoolId,
        createdAt: data.createdAt?.toDate() || new Date(),
        updatedAt: data.updatedAt?.toDate() || new Date(),
        isActive: data.isActive ?? true,
      };
    }
    return null;
  } catch (e) {
    console.error("[SchoolOS] fetchUserDoc error:", e);
    return null;
  }
}

export function AuthProvider({
  children,
  schoolId,
}: {
  children: React.ReactNode;
  schoolId: string;
}) {
  const [user, setUser] = useState<SchoolOSUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Listen to Firebase auth state changes
  useEffect(() => {
    const auth = getFirebaseAuth();

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const schoolUser = await fetchUserDoc(fbUser);
        setUser(schoolUser);
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    // Safety fallback
    const timeout = setTimeout(() => setLoading(false), 5000);

    return () => {
      unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

  // ── Sign In ───────────────────────────────────────────────────
  const signIn = useCallback(async (email: string, password: string) => {
    setError(null);
    setLoading(true);
    try {
      const auth = getFirebaseAuth();
      const { user: fbUser } = await signInWithEmailAndPassword(
        auth,
        email,
        password,
      );

      // Fetch user immediately — don't wait for onAuthStateChanged
      const schoolUser = await fetchUserDoc(fbUser);
      if (!schoolUser) {
        // Authenticated in Firebase but no Firestore profile — sign out to
        // avoid an inconsistent state and surface a clear error.
        await firebaseSignOut(auth);
        throw { code: "auth/profile-not-found" };
      }
      setUser(schoolUser);

      SchoolOSEvents.emit("auth.signed_in", {
        userId: fbUser.uid,
        role: schoolUser.role,
      });
    } catch (e: any) {
      setError(getErrorMessage(e.code));
      throw e;
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Sign In with Google ───────────────────────────────────────
  const signInWithGoogle = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const auth = getFirebaseAuth();
      const { user: fbUser } = await signInWithPopup(
        auth,
        new GoogleAuthProvider(),
      );

      // Check if user doc exists, if not create one
      const db = getFirebaseDb();
      const snap = await getDoc(doc(db, "users", fbUser.uid));
      if (!snap.exists()) {
        await setDoc(doc(db, "users", fbUser.uid), {
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName,
          photoURL: fbUser.photoURL,
          role: "student",
          schoolId,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const schoolUser = await fetchUserDoc(fbUser);
      setUser(schoolUser);

      SchoolOSEvents.emit("auth.signed_in", {
        userId: fbUser.uid,
        role: schoolUser?.role ?? "",
      });
    } catch (e: any) {
      setError(getErrorMessage(e.code));
      throw e;
    } finally {
      setLoading(false);
    }
  }, [schoolId]);

  // ── Sign Up ───────────────────────────────────────────────────
  const signUp = useCallback(
    async ({
      email,
      password,
      displayName,
      role,
      schoolId: sid,
    }: SignUpParams) => {
      setError(null);
      setLoading(true);
      try {
        const auth = getFirebaseAuth();
        const db = getFirebaseDb();

        const { user: fbUser } = await createUserWithEmailAndPassword(
          auth,
          email,
          password,
        );
        await updateProfile(fbUser, { displayName });

        await setDoc(doc(db, "users", fbUser.uid), {
          uid: fbUser.uid,
          email,
          displayName,
          role,
          schoolId: sid,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const schoolUser = await fetchUserDoc({ ...fbUser, displayName });
        setUser(schoolUser);

        SchoolOSEvents.emit("auth.signed_in", { userId: fbUser.uid, role });
      } catch (e: any) {
        setError(getErrorMessage(e.code));
        throw e;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // ── Sign Out ──────────────────────────────────────────────────
  const signOut = useCallback(async () => {
    const uid = user?.uid || "";
    await firebaseSignOut(getFirebaseAuth());
    setUser(null);
    SchoolOSEvents.emit("auth.signed_out", { userId: uid });
  }, [user]);

  // ── Reset Password ────────────────────────────────────────────
  const resetPassword = useCallback(async (email: string) => {
    setError(null);
    try {
      await sendPasswordResetEmail(getFirebaseAuth(), email);
    } catch (e: any) {
      setError(getErrorMessage(e.code));
      throw e;
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        signIn,
        signInWithGoogle,
        signUp,
        signOut,
        resetPassword,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx)
    throw new Error(
      "[SchoolOS] useAuth must be used inside <SchoolOSProvider>",
    );
  return ctx;
}

export function useRequireRole(role: UserRole | UserRole[]) {
  const { user } = useAuth();
  const roles = Array.isArray(role) ? role : [role];
  return user ? roles.includes(user.role) : false;
}

function getErrorMessage(code: string): string {
  const map: Record<string, string> = {
    "auth/user-not-found": "No account found with this email.",
    "auth/wrong-password": "Incorrect password.",
    "auth/invalid-credential": "Invalid email or password.",
    "auth/email-already-in-use": "An account already exists with this email.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/too-many-requests": "Too many attempts. Please try again later.",
    "auth/profile-not-found": "Account not found in system. Please contact your administrator.",
  };
  return map[code] || "An unexpected error occurred.";
}

export type { AuthContextValue, SignUpParams };
