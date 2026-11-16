import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Pencil, Archive, Download } from "lucide-react";
import {
  EMPLOYEE_FIELDS,
  POSITION_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  EMPLOYEE_STATUS_OPTIONS,
} from "../config/employeeFields";
import { useData } from "../context/DataContext";
import { usePermissions } from "../hooks/usePermissions";
import { useToast } from "../context/ToastContext";
import { applyFilters } from "../lib/filters";
import { exportCsv } from "../lib/exportCsv";
import { setStatus } from "../lib/firestoreHelpers";
import DataTable from "../components/DataTable";
import FilterBar from "../components/FilterBar";
import ConfirmDialog from "../components/ConfirmDialog";

export default function EmployeesList() {
  const navigate = useNavigate();
  const { employees, loading, refresh } = useData();
  const { can, visibleFields } = usePermissions();
  const toast = useToast();

  const [search, setSearch] = useState("");
  // Default to showing only currently-active staff; the Status filter can widen it.
  const [equals, setEquals] = useState({ employeeStatus: "active" });
  const [sort, setSort] = useState({ key: "fullName", dir: "asc" });
  const [archiveTarget, setArchiveTarget] = useState(null);

  const columns = visibleFields("employees", EMPLOYEE_FIELDS.filter((f) => f.inTable));

  const rows = useMemo(
    () =>
      applyFilters(employees, {
        search,
        searchKeys: ["fullName", "companyEmail", "personalEmail", "mobileNumber", "qualification"],
        equals,
        sort,
      }),
    [employees, search, equals, sort]
  );

  const onSort = (key) =>
    setSort((s) => ({ key, dir: s.key === key && s.dir === "asc" ? "desc" : "asc" }));
  const setFilter = (key, val) => setEquals((e) => ({ ...e, [key]: val }));
  const clearAll = () => {
    setSearch("");
    setEquals({ employeeStatus: "active" });
  };

  const confirmArchive = async () => {
    const t = archiveTarget;
    setArchiveTarget(null);
    try {
      await setStatus("employees", t.id, t.fullName, "archived");
      await refresh();
      toast.success("Employee archived");
    } catch {
      toast.error("Failed to archive employee");
    }
  };

  const filters = [
    { type: "select", key: "position", label: "Position", options: POSITION_OPTIONS },
    { type: "select", key: "employmentType", label: "Type", options: EMPLOYMENT_TYPE_OPTIONS },
    { type: "select", key: "employeeStatus", label: "Status", options: EMPLOYEE_STATUS_OPTIONS },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">Employees</h1>
        <div className="flex gap-2">
          <button
            onClick={() => exportCsv(rows, columns, "employees")}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            <Download size={15} /> Export CSV
          </button>
          {can("employees", "create") && (
            <button
              onClick={() => navigate("/employees/new")}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Plus size={16} /> Add Employee
            </button>
          )}
        </div>
      </div>

      <FilterBar
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search name, email, mobile…"
        filters={filters}
        values={equals}
        onChange={setFilter}
        onClear={clearAll}
        resultCount={rows.length}
        totalCount={employees.length}
      />

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        onRowClick={(r) => navigate(`/employees/${r.id}`)}
        sort={sort}
        onSort={onSort}
        sortableKeys={["fullName", "joinDate", "salary", "nextIncrementDate"]}
        emptyMessage="No employees yet. + Add your first employee."
        actions={(r) => (
          <>
            {can("employees", "edit") && (
              <IconBtn title="Edit" onClick={() => navigate(`/employees/${r.id}/edit`)}>
                <Pencil size={15} />
              </IconBtn>
            )}
            {can("employees", "archive") && (
              <IconBtn title="Archive" danger onClick={() => setArchiveTarget(r)}>
                <Archive size={15} />
              </IconBtn>
            )}
          </>
        )}
      />

      <ConfirmDialog
        open={!!archiveTarget}
        title="Archive employee?"
        message={archiveTarget ? `"${archiveTarget.fullName}" will be moved to Archived.` : ""}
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
