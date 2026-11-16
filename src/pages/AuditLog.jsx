import { useEffect, useState, useCallback } from "react";
import {
  collection,
  query,
  orderBy,
  limit,
  startAfter,
  getDocs,
  getCountFromServer,
  where,
  writeBatch,
  Timestamp,
} from "firebase/firestore";
import { Trash2 } from "lucide-react";
import { db } from "../firebase";
import { format } from "date-fns";
import { useToast } from "../context/ToastContext";
import Spinner from "../components/Spinner";
import ConfirmDialog from "../components/ConfirmDialog";

const PAGE = 100;
const BATCH = 450; // Firestore hard limit is 500 ops per batch.

const ACTION_STYLES = {
  create: "bg-green-100 text-green-700",
  update: "bg-blue-100 text-blue-700",
  archive: "bg-amber-100 text-amber-700",
  restore: "bg-slate-100 text-slate-600",
  delete: "bg-red-100 text-red-700",
};

export default function AuditLog() {
  const toast = useToast();

  const [logs, setLogs] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(true);

  const [entity, setEntity] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [purge, setPurge] = useState(null); // { count, fromTs, toTs }
  const [purging, setPurging] = useState(false);

  const loadMore = useCallback(async () => {
    setLoading(true);
    let q = query(collection(db, "auditLogs"), orderBy("at", "desc"), limit(PAGE));
    if (cursor) q = query(collection(db, "auditLogs"), orderBy("at", "desc"), startAfter(cursor), limit(PAGE));
    const snap = await getDocs(q);
    setLogs((prev) => [...prev, ...snap.docs.map((d) => ({ id: d.id, ...d.data() }))]);
    setCursor(snap.docs[snap.docs.length - 1] ?? cursor);
    if (snap.docs.length < PAGE) setDone(true);
    setLoading(false);
  }, [cursor]);

  useEffect(() => {
    loadMore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reload = async () => {
    setLogs([]);
    setCursor(null);
    setDone(false);
    setLoading(true);
    const snap = await getDocs(query(collection(db, "auditLogs"), orderBy("at", "desc"), limit(PAGE)));
    setLogs(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    setCursor(snap.docs[snap.docs.length - 1] ?? null);
    if (snap.docs.length < PAGE) setDone(true);
    setLoading(false);
  };

  const fromDate = from ? new Date(from) : null;
  const toDate = to ? new Date(`${to}T23:59:59`) : null;

  const filtered = logs.filter((l) => {
    if (entity !== "all" && l.entity !== entity) return false;
    const at = l.at?.toDate?.();
    if (fromDate && at && at < fromDate) return false;
    if (toDate && at && at > toDate) return false;
    return true;
  });

  // Count first so the confirmation can state exactly how many entries go —
  // getCountFromServer is one read regardless of how many match.
  const askPurge = async () => {
    if (!fromDate || !toDate) {
      toast.error("Set both From and To dates first");
      return;
    }
    if (fromDate > toDate) {
      toast.error("From date must be before To date");
      return;
    }
    try {
      const fromTs = Timestamp.fromDate(fromDate);
      const toTs = Timestamp.fromDate(toDate);
      const c = await getCountFromServer(
        query(collection(db, "auditLogs"), where("at", ">=", fromTs), where("at", "<=", toTs))
      );
      const count = c.data().count;
      if (count === 0) {
        toast.error("No audit entries in that date range");
        return;
      }
      setPurge({ count, fromTs, toTs });
    } catch {
      toast.error("Could not count entries in that range");
    }
  };

  const doPurge = async () => {
    const target = purge;
    setPurge(null);
    setPurging(true);
    try {
      let removed = 0;
      // Delete in batches until the range is empty.
      for (;;) {
        const snap = await getDocs(
          query(
            collection(db, "auditLogs"),
            where("at", ">=", target.fromTs),
            where("at", "<=", target.toTs),
            limit(BATCH)
          )
        );
        if (snap.empty) break;
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
        removed += snap.docs.length;
        if (snap.docs.length < BATCH) break;
      }
      toast.success(`Deleted ${removed} audit ${removed === 1 ? "entry" : "entries"}`);
      await reload();
    } catch {
      toast.error("Failed to delete audit entries");
    } finally {
      setPurging(false);
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-slate-900">Audit Log</h1>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <Field label="Entity">
          <select className={ctrl} value={entity} onChange={(e) => setEntity(e.target.value)}>
            <option value="all">All</option>
            <option value="account">Account</option>
            <option value="app">App</option>
            <option value="client">Client</option>
            <option value="employee">Employee</option>
            <option value="invoice">Invoice</option>
            <option value="user">User</option>
          </select>
        </Field>
        <Field label="From">
          <input type="date" className={ctrl} value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="To">
          <input type="date" className={ctrl} value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>

        <button
          onClick={askPurge}
          disabled={purging}
          title="Permanently delete every audit entry between the From and To dates"
          className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
        >
          <Trash2 size={15} />
          {purging ? "Deleting…" : "Delete in range"}
        </button>
      </div>

      <p className="text-xs text-slate-400">
        Deleting removes entries permanently and applies to the whole date range on the server — not
        just the rows loaded below. The Entity filter is not applied to deletion.
      </p>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2.5 font-medium">When</th>
              <th className="px-3 py-2.5 font-medium">Who</th>
              <th className="px-3 py-2.5 font-medium">Action</th>
              <th className="px-3 py-2.5 font-medium">Entity</th>
              <th className="px-3 py-2.5 font-medium">Name</th>
              <th className="px-3 py-2.5 font-medium">Changes</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((l, i) => (
              <tr key={l.id} className={`border-t border-slate-100 align-top ${i % 2 ? "bg-slate-50/40" : ""}`}>
                <td className="whitespace-nowrap px-3 py-2.5 text-slate-500">
                  {l.at?.toDate ? format(l.at.toDate(), "dd MMM yyyy HH:mm") : "—"}
                </td>
                <td className="px-3 py-2.5 text-slate-600">{l.userEmail}</td>
                <td className="px-3 py-2.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      ACTION_STYLES[l.action] ?? "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {l.action}
                  </span>
                </td>
                <td className="px-3 py-2.5 capitalize text-slate-600">{l.entity}</td>
                <td className="px-3 py-2.5 font-medium text-slate-800">{l.entityName}</td>
                <td className="px-3 py-2.5">
                  <Changes changes={l.changes} />
                </td>
              </tr>
            ))}
            {filtered.length === 0 && !loading && (
              <tr>
                <td colSpan={6} className="px-3 py-10 text-center text-slate-400">
                  No log entries.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {loading && <Spinner />}
      {!done && !loading && (
        <div className="text-center">
          <button
            onClick={loadMore}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Load more
          </button>
        </div>
      )}

      <ConfirmDialog
        open={!!purge}
        title="Delete audit entries?"
        message={
          purge
            ? `${purge.count} audit ${
                purge.count === 1 ? "entry" : "entries"
              } between ${from} and ${to} will be permanently deleted. Audit history cannot be recovered once removed.`
            : ""
        }
        confirmLabel="Delete permanently"
        danger
        onConfirm={doPurge}
        onCancel={() => setPurge(null)}
      />
    </div>
  );
}

function Changes({ changes }) {
  const keys = changes ? Object.keys(changes) : [];
  if (!keys.length) return <span className="text-slate-300">—</span>;
  return (
    <div className="space-y-0.5 text-xs text-slate-500">
      {keys.map((k) => (
        <div key={k}>
          <span className="font-medium text-slate-600">{k}</span>: {fmt(changes[k]?.from)} → {fmt(changes[k]?.to)}
        </div>
      ))}
    </div>
  );
}

function fmt(v) {
  if (v == null) return "∅";
  if (typeof v === "boolean") return v ? "YES" : "NO";
  if (v?.toDate) return format(v.toDate(), "dd MMM yyyy");
  const s = String(v);
  return s.length > 30 ? s.slice(0, 30) + "…" : s;
}

const ctrl = "rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-700";
const Field = ({ label, children }) => (
  <div className="flex flex-col gap-1">
    <label className="text-xs font-medium text-slate-500">{label}</label>
    {children}
  </div>
);
