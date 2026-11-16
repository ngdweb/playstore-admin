import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { firebaseConfig, db } from "../firebase";
import { logAction } from "./audit";

// Creates a sub-user WITHOUT signing the admin out, using a secondary app instance.
// `createUserWithEmailAndPassword` on the default app would replace the admin's session.
export async function createSubUser({ email, password, displayName, permissions }) {
  const adminUid = getAuth().currentUser.uid;
  const secondary = initializeApp(firebaseConfig, "secondary");
  const secondaryAuth = getAuth(secondary);

  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    // Stamp the Auth profile so this user's name shows up on records they touch.
    await updateProfile(cred.user, { displayName });

    await setDoc(doc(db, "users", cred.user.uid), {
      email,
      displayName,
      role: "subuser",
      status: "active",
      permissions,
      createdAt: serverTimestamp(),
      createdBy: adminUid,
    });

    await logAction({
      action: "create",
      entity: "user",
      entityId: cred.user.uid,
      entityName: displayName,
    });

    await secondaryAuth.signOut();
    return cred.user.uid;
  } finally {
    await deleteApp(secondary); // admin's own session is never touched
  }
}
