import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Pencil, Archive, Download } from "lucide-react";
import { CLIENT_FIELDS, CLIENT_REGION_OPTIONS } from "../config/clientFields";
import { useData } from "../context/DataContext";
import { usePermissions } from "../hooks/usePermissions";
import { useToast } from "../context/ToastContext";
import { applyFilters } from "../lib/filters";
import { exportCsv } from "../lib/exportCsv";
import { setStatus } from "../lib/firestoreHelpers";
import DataTable from "../components/DataTable";
import FilterBar from "../components/FilterBar";
import ConfirmDialog from "../components/ConfirmDialog";

export default function ClientsList() {
  const navigate = useNavigate();
  const { clients, loading, refresh } = useData();
  const { can, visibleFields } = usePermissions();
  const toast = useToast();

  const [search, setSearch] = useState("");
  const [equals, setEquals] = useState({});
  const [sort, setSort] = useState({ key: "name", dir: "asc" });
  const [archiveTarget, setArchiveTarget] = useState(null);

  const columns = visibleFields("clients", CLIENT_FIELDS.filter((f) => f.inTable));

  const rows = useMemo(
    () =>
      applyFilters(clients, {
        search,
        searchKeys: ["name", "company", "email", "phone", "gstNumber", "taxId", "city"],
        equals,
        sort,
      }),
    [clients, search, equals, sort]
  );

  const onSort = (key) =>
    setSort((s) => ({ key, dir: s.key === key && s.dir === "asc" ? "desc" : "asc" }));
  const setFilter = (key, val) => setEquals((e) => ({ ...e, [key]: val }));
  const clearAll = () => {
    setSearch("");
    setEquals({});
  };

  const confirmArchive = async () => {
    const target = archiveTarget;
    setArchiveTarget(null);
    try {
      await setStatus("clients", target.id, target.name, "archived");
      await refresh();
      toast.success("Client archived");
    } catch {
      toast.error("Failed to archive client");
    }
  };

  const filters = [
    { type: "select", key: "clientRegion", label: "Region", options: CLIENT_REGION_OPTIONS },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">Clients</h1>
        <div className="flex gap-2">
          <button
            onClick={() => exportCsv(rows, columns, "clients")}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            <Download size={15} /> Export CSV
          </button>
          {can("clients", "create") && (
            <button
              onClick={() => navigate("/clients/new")}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Plus size={16} /> Add Client
            </button>
          )}
        </div>
      </div>

      <FilterBar
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search name, company, email…"
        filters={filters}
        values={equals}
        onChange={setFilter}
        onClear={clearAll}
        resultCount={rows.length}
        totalCount={clients.length}
      />

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        onRowClick={(r) => navigate(`/clients/${r.id}`)}
        sort={sort}
        onSort={onSort}
        sortableKeys={["name"]}
        emptyMessage="No clients yet. + Add your first client."
        actions={(r) => (
          <>
            {can("clients", "edit") && (
              <IconBtn title="Edit" onClick={() => navigate(`/clients/${r.id}/edit`)}>
                <Pencil size={15} />
              </IconBtn>
            )}
            {can("clients", "archive") && (
              <IconBtn title="Archive" danger onClick={() => setArchiveTarget(r)}>
                <Archive size={15} />
              </IconBtn>
            )}
          </>
        )}
      />

      <ConfirmDialog
        open={!!archiveTarget}
        title="Archive client?"
        message={archiveTarget ? `"${archiveTarget.name}" will be moved to Archived.` : ""}
        confirmLabel="Archive"
        danger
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
