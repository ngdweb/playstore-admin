import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { db } from "../firebase";

export async function logAction({ action, entity, entityId, entityName, changes = {} }) {
  const u = getAuth().currentUser;
  if (!u) return;
  await addDoc(collection(db, "auditLogs"), {
    action,
    entity,
    entityId,
    entityName,
    changes,
    userId: u.uid,
    userEmail: u.email,
    at: serverTimestamp(),
  });
}

// Build a { field: {from, to} } diff — call before every update.
export function diff(prev, next) {
  const out = {};
  for (const k of Object.keys(next)) {
    if (JSON.stringify(prev?.[k]) !== JSON.stringify(next[k])) {
      out[k] = { from: prev?.[k] ?? null, to: next[k] };
    }
  }
  return out;
}
