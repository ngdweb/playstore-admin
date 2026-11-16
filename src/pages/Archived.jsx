import { useEffect, useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { useData } from "../context/DataContext";
import { usePermissions } from "../hooks/usePermissions";
import { useToast } from "../context/ToastContext";
import { setStatus, deleteEntity } from "../lib/firestoreHelpers";
import { formatDate } from "../lib/dates";
import Spinner from "../components/Spinner";
import ConfirmDialog from "../components/ConfirmDialog";

const STEP = 50;

// Each archived tab: which permission gates it, which collection to restore into,
// and how to read the primary name + secondary column off a row.
const TABS = [
  { key: "accounts", perm: "accounts", collection: "accounts", label: "Accounts", name: (r) => r.accountName, subLabel: "Created Email", sub: (r) => r.createdEmail },
  { key: "apps", perm: "apps", collection: "apps", label: "Apps", name: (r) => r.appName, subLabel: "Account", sub: (r) => r.accountName },
  { key: "clients", perm: "clients", collection: "clients", label: "Clients", name: (r) => r.name, subLabel: "Email", sub: (r) => r.email },
  { key: "employees", perm: "employees", collection: "employees", label: "Employees", name: (r) => r.fullName, subLabel: "Company Email", sub: (r) => r.companyEmail },
  // Invoices are admin-only; the whole Archived screen is already admin-gated.
  { key: "invoices", perm: "accounts", collection: "invoices", label: "Invoices", name: (r) => r.invoiceNumber, subLabel: "Client", sub: (r) => r.clientName },
];

export default function Archived() {
  const {
    archivedAccounts,
    archivedApps,
    archivedClients,
    archivedEmployees,
    archivedInvoices,
    archivedLoading,
    loadArchived,
    refresh,
  } = useData();
  const { can } = usePermissions();
  const toast = useToast();

  const lists = {
    accounts: archivedAccounts,
    apps: archivedApps,
    clients: archivedClients,
    employees: archivedEmployees,
    invoices: archivedInvoices,
  };

  const visibleTabs = TABS.filter((t) => can(t.perm, "view"));
  const [tab, setTab] = useState(visibleTabs[0]?.key ?? "accounts");
  const [limit, setLimit] = useState(STEP);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (Object.values(lists).some((l) => l == null)) loadArchived();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [archivedAccounts, archivedApps, archivedClients, archivedEmployees, archivedInvoices]);

  const current = TABS.find((t) => t.key === tab) ?? TABS[0];
  const list = lists[tab] ?? [];
  const shown = list.slice(0, limit);

  const restore = async (row) => {
    try {
      await setStatus(current.collection, row.id, current.name(row), "active");
      await refresh();
      await loadArchived();
      toast.success("Restored");
    } catch {
      toast.error("Failed to restore");
    }
  };

  const doDelete = async () => {
    const row = deleteTarget;
    setDeleteTarget(null);
    try {
      await deleteEntity(current.collection, row.id, current.name(row));
      await loadArchived();
      toast.success("Deleted permanently");
    } catch {
      toast.error("Failed to delete");
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-slate-900">Archived</h1>

      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        {visibleTabs.map((t) => (
          <Tab
            key={t.key}
            active={tab === t.key}
            onClick={() => {
              setTab(t.key);
              setLimit(STEP);
            }}
          >
            {t.label} ({lists[t.key]?.length ?? "…"})
          </Tab>
        ))}
      </div>

      {archivedLoading ? (
        <Spinner />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2.5 font-medium">Name</th>
                <th className="px-3 py-2.5 font-medium">{current.subLabel}</th>
                <th className="px-3 py-2.5 font-medium">Archived / Updated</th>
                <th className="px-3 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r, i) => (
                <tr key={r.id} className={`border-t border-slate-100 ${i % 2 ? "bg-slate-50/40" : ""}`}>
                  <td className="px-3 py-2.5 font-medium text-slate-800">{current.name(r) || "—"}</td>
                  <td className="px-3 py-2.5 text-slate-600">{current.sub(r) || "—"}</td>
                  <td className="px-3 py-2.5 text-slate-500">{formatDate(r.updatedAt)}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex justify-end gap-2">
                      {can(current.perm, "archive") && (
                        <button
                          onClick={() => restore(r)}
                          className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                          <RotateCcw size={13} /> Restore
                        </button>
                      )}
                      {can(current.perm, "archive") && (
                        <button
                          onClick={() => setDeleteTarget(r)}
                          className="flex items-center gap-1.5 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          <Trash2 size={13} /> Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {shown.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-3 py-10 text-center text-slate-400">
                    Nothing archived here.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {list.length > limit && (
        <div className="text-center">
          <button
            onClick={() => setLimit((l) => l + STEP)}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Load more
          </button>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete permanently?"
        message={
          deleteTarget
            ? `"${current.name(deleteTarget) || "This record"}" will be permanently deleted. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete permanently"
        danger
        onConfirm={doDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function Tab({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${
        active ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-700"
      }`}
    >
      {children}
    </button>
  );
}
