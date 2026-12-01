import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { db } from "../firebase";

// A compare link is a shareable, persistent snapshot of the apps picked with
// "Open selected". It stores only the header fields each compare box shows (no
// Timestamps, no sensitive data), so the doc stays small and safe to share.
const COLLECTION = "compareLinks";

function actorName() {
  const u = getAuth().currentUser;
  return u?.displayName || u?.email || null;
}

// Keep only the fields the compare box renders. Firestore rejects `undefined`,
// so every field falls back to null.
function trimItem({ kind, data } = {}) {
  const d = data || {};
  return {
    kind: kind === "portfolio" ? "portfolio" : "app",
    data: {
      id: d.id ?? null,
      appName: d.appName ?? "",
      accountName: d.accountName ?? null,
      clientName: d.clientName ?? null,
      appStatus: d.appStatus ?? null,
      type: d.type ?? null,
      storeType: d.storeType ?? null,
      platform: d.platform ?? null,
      appVersion: d.appVersion ?? null,
      iconUrl: d.iconUrl ?? null,
      appUrl: d.appUrl ?? null,
      notes: d.notes ?? null,
    },
  };
}

function makeTitle(items) {
  const first = items[0]?.data?.appName || "Apps";
  return items.length > 1 ? `${first} +${items.length - 1}` : first;
}

export async function createCompareLink(items) {
  const trimmed = items.map(trimItem);
  const ref = await addDoc(collection(db, COLLECTION), {
    title: makeTitle(items),
    items: trimmed,
    count: trimmed.length,
    createdAt: serverTimestamp(),
    createdByName: actorName(),
  });
  return ref.id;
}

export async function getCompareLink(id) {
  const snap = await getDoc(doc(db, COLLECTION, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function listCompareLinks() {
  const snap = await getDocs(query(collection(db, COLLECTION), orderBy("createdAt", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function deleteCompareLink(id) {
  await deleteDoc(doc(db, COLLECTION, id));
}

// Open the compare screen for the picked apps in a NEW tab. We open the tab
// synchronously (inside the click gesture, so it isn't pop-up-blocked), create
// the link, then point the tab at it. If the browser blocked the tab, we fall
// back to navigating the current one. `navigate` is react-router's navigate.
export async function openCompare(items, navigate, onError) {
  if (!items || items.length === 0) return;
  const tab = window.open("", "_blank");
  if (tab) {
    tab.document.write(
      "<!doctype html><title>Opening…</title>" +
        "<body style='font:16px system-ui,sans-serif;padding:24px;color:#334155'>Opening compare…</body>"
    );
  }
  try {
    const id = await createCompareLink(items);
    if (tab && !tab.closed) tab.location.href = `/apps/compare/${id}`;
    else navigate(`/apps/compare/${id}`);
  } catch (e) {
    if (tab && !tab.closed) tab.close();
    onError?.(e);
  }
}
