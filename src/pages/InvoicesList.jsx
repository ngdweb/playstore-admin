import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Pencil, Archive, Download, FileText } from "lucide-react";
import {
  INVOICE_FIELDS,
  INVOICE_STATUS_OPTIONS,
  CLIENT_TYPE_OPTIONS,
} from "../config/invoiceFields";
import { useData } from "../context/DataContext";
import { useToast } from "../context/ToastContext";
import { applyFilters } from "../lib/filters";
import { exportCsv } from "../lib/exportCsv";
import { setStatus } from "../lib/firestoreHelpers";
import { formatMoney } from "../lib/invoice";
import DataTable from "../components/DataTable";
import FilterBar from "../components/FilterBar";
import ConfirmDialog from "../components/ConfirmDialog";

const STATUS_STYLES = {
  draft: "bg-slate-100 text-slate-600",
  sent: "bg-blue-100 text-blue-700",
  paid: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

export default function InvoicesList() {
  const navigate = useNavigate();
  const { invoices, clients, loading, refresh } = useData();
  const toast = useToast();

  const [search, setSearch] = useState("");
  const [equals, setEquals] = useState({});
  const [sort, setSort] = useState({ key: "invoiceDate", dir: "desc" });
  const [archiveTarget, setArchiveTarget] = useState(null);

  const rows = useMemo(
    () =>
      applyFilters(invoices, {
        search,
        searchKeys: ["invoiceNumber", "clientName", "notes"],
        equals,
        sort,
      }),
    [invoices, search, equals, sort]
  );

  // Money and status need currency-aware / badge rendering, so override those cells.
  const columns = useMemo(
    () =>
      INVOICE_FIELDS.filter((f) => f.inTable).map((f) => {
        if (f.key === "total")
          return { ...f, render: (r) => <span className="font-medium">{formatMoney(r.total, r.clientType)}</span> };
        if (f.key === "invoiceStatus")
          return {
            ...f,
            render: (r) => (
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  STATUS_STYLES[r.invoiceStatus] ?? "bg-slate-100 text-slate-600"
                }`}
              >
                {INVOICE_STATUS_OPTIONS.find((o) => o.value === r.invoiceStatus)?.label ??
                  r.invoiceStatus ??
                  "—"}
              </span>
            ),
          };
        return f;
      }),
    []
  );

  const onSort = (key) =>
    setSort((s) => ({ key, dir: s.key === key && s.dir === "asc" ? "desc" : "asc" }));
  const setFilter = (key, val) => setEquals((e) => ({ ...e, [key]: val }));
  const clearAll = () => {
    setSearch("");
    setEquals({});
  };

  const confirmArchive = async () => {
    const t = archiveTarget;
    setArchiveTarget(null);
    try {
      await setStatus("invoices", t.id, t.invoiceNumber, "archived");
      await refresh();
      toast.success("Invoice archived");
    } catch {
      toast.error("Failed to archive invoice");
    }
  };

  // Outstanding = everything billed that isn't paid or cancelled.
  const outstanding = useMemo(() => {
    const acc = { indian: 0, international: 0 };
    for (const i of rows) {
      if (i.invoiceStatus === "paid" || i.invoiceStatus === "cancelled") continue;
      acc[i.clientType === "indian" ? "indian" : "international"] += Number(i.total) || 0;
    }
    return acc;
  }, [rows]);

  const filters = [
    { type: "select", key: "invoiceStatus", label: "Status", options: INVOICE_STATUS_OPTIONS },
    { type: "select", key: "clientType", label: "Type", options: CLIENT_TYPE_OPTIONS },
    {
      type: "select",
      key: "clientId",
      label: "Client",
      options: clients.map((c) => ({ value: c.id, label: c.name })),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">Invoices</h1>
        <div className="flex gap-2">
          <button
            onClick={() => exportCsv(rows, columns, "invoices")}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            <Download size={15} /> Export CSV
          </button>
          <button
            onClick={() => navigate("/invoices/new")}
            className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Plus size={16} /> Create Invoice
          </button>
        </div>
      </div>

      {/* Outstanding totals, per currency (they can't be summed together). */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Outstanding (Indian)
          </div>
          <div className="mt-1 text-2xl font-semibold text-slate-900">
            {formatMoney(outstanding.indian, "indian")}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Outstanding (International)
          </div>
          <div className="mt-1 text-2xl font-semibold text-slate-900">
            {formatMoney(outstanding.international, "international")}
          </div>
        </div>
      </div>

      <FilterBar
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search invoice #, client…"
        filters={filters}
        values={equals}
        onChange={setFilter}
        onClear={clearAll}
        resultCount={rows.length}
        totalCount={invoices.length}
      />

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        onRowClick={(r) => navigate(`/invoices/${r.id}`)}
        sort={sort}
        onSort={onSort}
        sortableKeys={["invoiceNumber", "invoiceDate", "dueDate", "total"]}
        emptyMessage="No invoices yet. + Create your first invoice."
        actions={(r) => (
          <>
            <IconBtn title="Open / print" onClick={() => navigate(`/invoices/${r.id}`)}>
              <FileText size={15} />
            </IconBtn>
            <IconBtn title="Edit" onClick={() => navigate(`/invoices/${r.id}/edit`)}>
              <Pencil size={15} />
            </IconBtn>
            <IconBtn title="Archive" danger onClick={() => setArchiveTarget(r)}>
              <Archive size={15} />
            </IconBtn>
          </>
        )}
      />

      <ConfirmDialog
        open={!!archiveTarget}
        title="Archive invoice?"
        message={archiveTarget ? `"${archiveTarget.invoiceNumber}" will be moved to Archived.` : ""}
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
