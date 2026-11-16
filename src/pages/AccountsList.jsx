import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Pencil, Archive, Download } from "lucide-react";
import { ACCOUNT_FIELDS } from "../config/accountFields";
import { useData } from "../context/DataContext";
import { usePermissions } from "../hooks/usePermissions";
import { useToast } from "../context/ToastContext";
import { applyFilters } from "../lib/filters";
import { exportCsv } from "../lib/exportCsv";
import { archiveAccountWithApps, setStatus } from "../lib/firestoreHelpers";
import DataTable from "../components/DataTable";
import FilterBar from "../components/FilterBar";
import ConfirmDialog from "../components/ConfirmDialog";

export default function AccountsList() {
  const navigate = useNavigate();
  const { accounts, apps, loading, refresh } = useData();
  const { can, visibleFields } = usePermissions();
  const toast = useToast();

  const [search, setSearch] = useState("");
  const [equals, setEquals] = useState({});
  const [sort, setSort] = useState({ key: "accountName", dir: "asc" });
  const [archiveTarget, setArchiveTarget] = useState(null);

  const columns = visibleFields("accounts", ACCOUNT_FIELDS.filter((f) => f.inTable));

  const appCountByAccount = useMemo(() => {
    const m = {};
    for (const a of apps) m[a.accountId] = (m[a.accountId] ?? 0) + 1;
    return m;
  }, [apps]);

  const rows = useMemo(
    () =>
      applyFilters(accounts, {
        search,
        searchKeys: ["accountName", "createdEmail", "accessEmail"],
        equals,
        sort,
      }),
    [accounts, search, equals, sort]
  );

  const onSort = (key) =>
    setSort((s) => ({ key, dir: s.key === key && s.dir === "asc" ? "desc" : "asc" }));

  const setFilter = (key, val) => setEquals((e) => ({ ...e, [key]: val }));
  const clearAll = () => {
    setSearch("");
    setEquals({});
  };

  const confirmArchive = async (alsoApps) => {
    const target = archiveTarget;
    setArchiveTarget(null);
    try {
      const activeApps = apps.filter((a) => a.accountId === target.id);
      if (alsoApps && activeApps.length) {
        await archiveAccountWithApps(target.id, target.accountName, activeApps);
      } else {
        await setStatus("accounts", target.id, target.accountName, "archived");
      }
      await refresh();
      toast.success("Account archived");
    } catch {
      toast.error("Failed to archive account");
    }
  };

  const filters = [
    { type: "boolean", key: "accountVerified", label: "Account Verified" },
    { type: "boolean", key: "paymentVerified", label: "Payment Verified" },
    { type: "boolean", key: "vps", label: "VPS" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">Accounts</h1>
        <div className="flex gap-2">
          <button
            onClick={() => exportCsv(rows, columns, "accounts")}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            <Download size={15} /> Export CSV
          </button>
          {can("accounts", "create") && (
            <button
              onClick={() => navigate("/accounts/new")}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Plus size={16} /> Add Account
            </button>
          )}
        </div>
      </div>

      <FilterBar
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search name, email…"
        filters={filters}
        values={equals}
        onChange={setFilter}
        onClear={clearAll}
        resultCount={rows.length}
        totalCount={accounts.length}
      />

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        onRowClick={(r) => navigate(`/accounts/${r.id}`)}
        sort={sort}
        onSort={onSort}
        sortableKeys={["accountName"]}
        extraColumns={[
          {
            key: "_apps",
            label: "Apps",
            render: (r) => (
              <span className="font-medium text-slate-700">{appCountByAccount[r.id] ?? 0}</span>
            ),
          },
          {
            key: "_updatedBy",
            label: "Updated By",
            render: (r) => r.updatedByName || r.createdByName || <span className="text-slate-300">—</span>,
          },
        ]}
        emptyMessage="No accounts yet. + Add your first account."
        actions={(r) => (
          <>
            {can("accounts", "edit") && (
              <IconBtn title="Edit" onClick={() => navigate(`/accounts/${r.id}/edit`)}>
                <Pencil size={15} />
              </IconBtn>
            )}
            {can("accounts", "archive") && (
              <IconBtn title="Archive" danger onClick={() => setArchiveTarget(r)}>
                <Archive size={15} />
              </IconBtn>
            )}
          </>
        )}
      />

      <ConfirmDialog
        open={!!archiveTarget}
        title="Archive account?"
        message={
          archiveTarget
            ? `"${archiveTarget.accountName}" will be moved to Archived.`
            : ""
        }
        confirmLabel="Archive"
        danger
        checkbox={
          archiveTarget && apps.some((a) => a.accountId === archiveTarget.id)
            ? {
                label: `Also archive its ${
                  apps.filter((a) => a.accountId === archiveTarget.id).length
                } active app(s)`,
                defaultChecked: true,
              }
            : undefined
        }
        onConfirm={confirmArchive}
        onCancel={() => setArchiveTarget(null)}
      />
    </div>
  );
}

function IconBtn({ children, title, onClick, danger }) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`rounded-lg p-1.5 ${
        danger ? "text-red-500 hover:bg-red-50" : "text-slate-500 hover:bg-slate-100"
      }`}
    >
      {children}
    </button>
  );
}
