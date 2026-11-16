import {
  addDoc,
  doc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  writeBatch,
  arrayUnion,
  arrayRemove,
  serverTimestamp,
} from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { db } from "../firebase";
import { logAction, diff } from "./audit";

const SINGULAR = {
  accounts: "account",
  apps: "app",
  portfolioApps: "portfolioApp",
  clients: "client",
  employees: "employee",
  salaryHistory: "salaryEntry",
  invoices: "invoice",
};

// Human-readable name of whoever is performing the write. displayName is synced
// onto the Auth profile (see AuthContext / createSubUser), with email as fallback.
function actorName() {
  const u = getAuth().currentUser;
  return u?.displayName || u?.email || null;
}

// ---- CREATE -------------------------------------------------------------
export async function createEntity(collectionName, data, entityName) {
  const uid = getAuth().currentUser?.uid ?? null;
  const name = actorName();
  const ref = await addDoc(collection(db, collectionName), {
    ...data,
    status: "active",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: uid,
    createdByName: name,
    updatedByName: name,
  });
  await logAction({
    action: "create",
    entity: SINGULAR[collectionName],
    entityId: ref.id,
    entityName,
  });
  return ref.id;
}

// ---- UPDATE (generic) ---------------------------------------------------
// `data` should contain ONLY the fields being written (already permission-filtered
// by the caller so hidden fields are never overwritten).
export async function updateEntity(collectionName, id, data, prevData, entityName) {
  // updatedByName is stamped outside `data` so it never appears in the audit diff.
  await updateDoc(doc(db, collectionName, id), {
    ...data,
    updatedByName: actorName(),
    updatedAt: serverTimestamp(),
  });
  const changes = diff(prevData, data);
  await logAction({
    action: "update",
    entity: SINGULAR[collectionName],
    entityId: id,
    entityName,
    changes,
  });
}

// ---- UPDATE ACCOUNT (with denormalized name sync) -----------------------
// Renaming an account must sync `accountName` on every one of its apps.
export async function updateAccount(id, data, prevData) {
  const batch = writeBatch(db);
  batch.update(doc(db, "accounts", id), {
    ...data,
    updatedByName: actorName(),
    updatedAt: serverTimestamp(),
  });

  // Keep denormalized copies on the account's apps in sync.
  const denorm = {};
  if (data.accountName !== undefined && prevData.accountName !== data.accountName)
    denorm.accountName = data.accountName;
  if (data.storeType !== undefined && prevData.storeType !== data.storeType)
    denorm.storeType = data.storeType;

  if (Object.keys(denorm).length) {
    const apps = await getDocs(
      query(collection(db, "apps"), where("accountId", "==", id))
    );
    // Firestore batch limit is 500 ops; our scale (<= ~1000 apps total, far fewer
    // per account) stays well under that.
    apps.forEach((a) => batch.update(a.ref, denorm));
  }

  await batch.commit();

  await logAction({
    action: "update",
    entity: "account",
    entityId: id,
    entityName: data.accountName ?? prevData.accountName,
    changes: diff(prevData, data),
  });
}

// ---- ARCHIVE / RESTORE --------------------------------------------------
export async function setStatus(collectionName, id, name, status) {
  await updateDoc(doc(db, collectionName, id), {
    status,
    updatedByName: actorName(),
    updatedAt: serverTimestamp(),
  });
  await logAction({
    action: status === "archived" ? "archive" : "restore",
    entity: SINGULAR[collectionName],
    entityId: id,
    entityName: name,
  });
}

// Archive an account and (optionally) all of its active apps in one batch.
export async function archiveAccountWithApps(accountId, accountName, apps) {
  const batch = writeBatch(db);
  const name = actorName();
  batch.update(doc(db, "accounts", accountId), {
    status: "archived",
    updatedByName: name,
    updatedAt: serverTimestamp(),
  });
  apps.forEach((app) =>
    batch.update(doc(db, "apps", app.id), {
      status: "archived",
      updatedByName: name,
      updatedAt: serverTimestamp(),
    })
  );
  await batch.commit();

  await logAction({
    action: "archive",
    entity: "account",
    entityId: accountId,
    entityName: accountName,
  });
  for (const app of apps) {
    await logAction({
      action: "archive",
      entity: "app",
      entityId: app.id,
      entityName: app.appName,
    });
  }
}

// ---- PORTFOLIO ACCESS ---------------------------------------------------
// Set exactly which apps a user may see in their Portfolio. The membership is
// stored on each app as `portfolioUserIds` (so the security rule can enforce
// per-app read access). `allApps` is the full active app list (from DataContext).
export async function setUserPortfolio(uid, selectedIds, allItems, collectionName = "apps") {
  const selected = new Set(selectedIds);
  const batch = writeBatch(db);
  let ops = 0;
  for (const item of allItems) {
    const has = (item.portfolioUserIds || []).includes(uid);
    const want = selected.has(item.id);
    if (has === want) continue; // no change for this item
    batch.update(doc(db, collectionName, item.id), {
      portfolioUserIds: want ? arrayUnion(uid) : arrayRemove(uid),
    });
    ops++;
  }
  if (ops) await batch.commit();
  return ops;
}

// ---- UPDATE CLIENT ------------------------------------------------------
// Clients have no child records, so this is a plain update + audit entry.
export async function updateClient(id, data, prevData) {
  await updateDoc(doc(db, "clients", id), {
    ...data,
    updatedByName: actorName(),
    updatedAt: serverTimestamp(),
  });

  await logAction({
    action: "update",
    entity: "client",
    entityId: id,
    entityName: data.name ?? prevData.name,
    changes: diff(prevData, data),
  });
}

// ---- UPDATE EMPLOYEE (with denormalized name sync) ----------------------
export async function updateEmployee(id, data, prevData) {
  const batch = writeBatch(db);
  batch.update(doc(db, "employees", id), {
    ...data,
    updatedByName: actorName(),
    updatedAt: serverTimestamp(),
  });

  if (data.fullName !== undefined && prevData.fullName !== data.fullName) {
    const history = await getDocs(
      query(collection(db, "salaryHistory"), where("employeeId", "==", id))
    );
    history.forEach((h) => batch.update(h.ref, { employeeName: data.fullName }));
  }

  await batch.commit();

  await logAction({
    action: "update",
    entity: "employee",
    entityId: id,
    entityName: data.fullName ?? prevData.fullName,
    changes: diff(prevData, data),
  });
}

// Recompute an employee's current salary from their latest salary-history entry.
// Called after any add/edit/delete of a salary record.
export async function recalcEmployeeSalary(employeeId) {
  const snap = await getDocs(
    query(
      collection(db, "salaryHistory"),
      where("employeeId", "==", employeeId),
      where("status", "==", "active")
    )
  );
  let best = null;
  snap.forEach((d) => {
    const e = d.data();
    const t = e.effectiveDate?.toMillis?.() ?? 0;
    if (!best || t > best.t) best = { t, amount: e.amount ?? null };
  });
  await updateDoc(doc(db, "employees", employeeId), {
    salary: best ? best.amount : null,
    updatedAt: serverTimestamp(),
  });
}

// ---- APP VERSION TASKS --------------------------------------------------
// The next-version checklist is stored as an array on the app doc (small, tightly
// coupled to the app, so no extra collection/reads). Persisted in one write.
export async function saveAppVersionTasks(appId, tasks) {
  await updateDoc(doc(db, "apps", appId), {
    versionTasks: tasks,
    updatedByName: actorName(),
    updatedAt: serverTimestamp(),
  });
}

// ---- HARD DELETE (portfolio apps only) ----------------------------------
export async function deleteEntity(collectionName, id, name) {
  await deleteDoc(doc(db, collectionName, id));
  await logAction({
    action: "delete",
    entity: SINGULAR[collectionName],
    entityId: id,
    entityName: name,
  });
}
