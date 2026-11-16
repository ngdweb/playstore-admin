import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signOut as fbSignOut, updateProfile } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // Firebase Auth user
  const [profile, setProfile] = useState(null); // users/{uid} doc
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setAccessDenied(false);
      if (!u) {
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }
      // Fetch the users/{uid} profile. Reject if missing or not active.
      try {
        const snap = await getDoc(doc(db, "users", u.uid));
        if (!snap.exists() || snap.data().status !== "active") {
          setAccessDenied(true);
          await fbSignOut(auth);
          setUser(null);
          setProfile(null);
        } else {
          const data = snap.data();
          // Keep the Auth profile's displayName in sync so writes can stamp a
          // human-readable "last updated by" name (getAuth().currentUser.displayName).
          if (data.displayName && u.displayName !== data.displayName) {
            try {
              await updateProfile(u, { displayName: data.displayName });
            } catch {
              /* non-critical */
            }
          }
          setUser(u);
          setProfile({ id: snap.id, ...data });
        }
      } catch {
        // A rules error or missing doc = no access.
        setAccessDenied(true);
        await fbSignOut(auth);
        setUser(null);
        setProfile(null);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  const signOut = () => fbSignOut(auth);

  return (
    <AuthCtx.Provider
      value={{ user, profile, loading, accessDenied, signOut, clearDenied: () => setAccessDenied(false) }}
    >
      {children}
    </AuthCtx.Provider>
  );
}
