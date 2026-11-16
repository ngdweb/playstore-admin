import { useMemo, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Pencil, Archive, Plus, Trash2, X, TrendingUp } from "lucide-react";
import { EMPLOYEE_FIELDS } from "../config/employeeFields";
import { SALARY_HISTORY_FIELDS, SALARY_ENTRY_TYPE_OPTIONS } from "../config/salaryHistoryFields";
import { useData } from "../context/DataContext";
import { usePermissions } from "../hooks/usePermissions";
import { useToast } from "../context/ToastContext";
import {
  setStatus,
  createEntity,
  updateEntity,
  deleteEntity,
  recalcEmployeeSalary,
} from "../lib/firestoreHelpers";
import { formatDate } from "../lib/dates";
import { BoolBadge } from "../components/Badge";
import EntityForm from "../components/EntityForm";
import ConfirmDialog from "../components/ConfirmDialog";

const STATUS_STYLES = {
  active: "bg-green-100 text-green-700",
  notice: "bg-amber-100 text-amber-700",
  left: "bg-slate-200 text-slate-600",
};

const money = (n) => (n == null || n === "" ? "—" : `₹${Number(n).toLocaleString()}`);

export default function EmployeeDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { employees, salaryHistory, refresh } = useData();
  const { can, isFieldVisible } = usePermissions();
  const toast = useToast();

  const [confirming, setConfirming] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [deleteEntry, setDeleteEntry] = useState(null);
  const [busy, setBusy] = useState(false);

  const employee = employees.find((e) => e.id === id);

  // Ascending so we can compute the change vs the previous salary.
  const history = useMemo(() => {
    const rows = salaryHistory
      .filter((h) => h.employeeId === id)
      .sort((a, b) => (a.effectiveDate?.toMillis?.() ?? 0) - (b.effectiveDate?.toMillis?.() ?? 0));
    return rows.map((r, i) => ({
      ...r,
      _delta: i > 0 && r.amount != null && rows[i - 1].amount != null ? r.amount - rows[i - 1].amount : null,
    }));
  }, [salaryHistory, id]);

  const historyDesc = useMemo(() => [...history].reverse(), [history]);

  if (!employee) {
    return (
      <div className="space-y-4">
        <Back />
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
          Employee not found (they may be archived).
        </div>
      </div>
    );
  }

  const fields = EMPLOYEE_FIELDS.filter((f) => isFieldVisible("employees", f.key));
  const canSeeSalary = isFieldVisible("employees", "salary");
  const entryFields = SALARY_HISTORY_FIELDS.filter((f) => f.key !== "employeeId");

  const archive = async () => {
    setConfirming(false);
    try {
      await setStatus("employees", employee.id, employee.fullName, "archived");
      await refresh();
      toast.success("Employee archived");
      navigate("/employees");
    } catch {
      toast.error("Failed to archive");
    }
  };

  const saveEntry = async (data) => {
    setBusy(true);
    const payload = { ...data, employeeId: id, employeeName: employee.fullName };
    try {
      if (editingEntry) {
        await updateEntity("salaryHistory", editingEntry.id, payload, editingEntry, employee.fullName);
        toast.success("Salary entry updated");
      } else {
        await createEntity("salaryHistory", payload, employee.fullName);
        toast.success("Salary entry added");
      }
      await recalcEmployeeSalary(id); // keep Current Salary in sync
      await refresh();
      setFormOpen(false);
      setEditingEntry(null);
    } catch {
      toast.error("Failed to save salary entry");
    } finally {
      setBusy(false);
    }
  };

  const doDeleteEntry = async () => {
    const e = deleteEntry;
    setDeleteEntry(null);
    try {
      await deleteEntity("salaryHistory", e.id, employee.fullName);
      await recalcEmployeeSalary(id);
      await refresh();
      toast.success("Salary entry deleted");
    } catch {
      toast.error("Failed to delete entry");
    }
  };

  return (
    <div className="space-y-6">
      <Back />

      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold text-slate-900">{employee.fullName}</h1>
            {employee.employeeStatus && (
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  STATUS_STYLES[employee.employeeStatus] ?? "bg-slate-100 text-slate-600"
                }`}
              >
                {employee.employeeStatus === "notice"
                  ? "On Notice"
                  : employee.employeeStatus === "left"
                  ? "Left"
                  : "Active"}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500">
            {labelOf(EMPLOYEE_FIELDS, "position", employee.position)}
            {employee.joinDate && ` · joined ${formatDate(employee.joinDate)}`}
          </p>
        </div>
        <div className="flex gap-2">
          {can("employees", "edit") && (
            <button
              onClick={() => navigate(`/employees/${id}/edit`)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <Pencil size={15} /> Edit
            </button>
          )}
          {can("employees", "archive") && (
            <button
              onClick={() => setConfirming(true)}
              className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              <Archive size={15} /> Archive
            </button>
          )}
        </div>
      </div>

      {/* Salary summary */}
      {canSeeSalary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4">
            <div className="text-xs font-medium uppercase tracking-wide text-indigo-500">
              Current Salary
            </div>
            <div className="mt-1 text-3xl font-semibold text-indigo-700">{money(employee.salary)}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Increments</div>
            <div className="mt-1 text-3xl font-semibold text-slate-900">
              {history.filter((h) => h.entryType === "increment" || h.entryType === "mid_increment").length}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Next Increment Due
            </div>
            <div className="mt-1 text-lg font-semibold text-slate-900">
              {employee.nextIncrementDate ? formatDate(employee.nextIncrementDate) : "—"}
            </div>
          </div>
        </div>
      )}

      {/* Profile */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
          {fields.map((f) => (
            <div key={f.key} className="flex justify-between gap-4 border-b border-slate-50 py-1.5">
              <dt className="text-sm text-slate-500">{f.label}</dt>
              <dd className="text-right text-sm font-medium text-slate-800">
                <Value field={f} value={employee[f.key]} />
              </dd>
            </div>
          ))}
        </dl>
      </div>

      {/* Salary history */}
      {canSeeSalary && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              Salary History <span className="text-sm font-normal text-slate-400">({history.length})</span>
            </h2>
            {can("employees", "edit") && (
              <button
                onClick={() => {
                  setEditingEntry(null);
                  setFormOpen(true);
                }}
                className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                <Plus size={16} /> Add Salary / Increment
              </button>
            )}
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2.5 font-medium">Effective Date</th>
                  <th className="px-3 py-2.5 font-medium">Type</th>
                  <th className="px-3 py-2.5 font-medium">Amount</th>
                  <th className="px-3 py-2.5 font-medium">Change</th>
                  <th className="px-3 py-2.5 font-medium">Note</th>
                  <th className="px-3 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {historyDesc.map((h, i) => (
                  <tr key={h.id} className={`border-t border-slate-100 ${i % 2 ? "bg-slate-50/40" : ""}`}>
                    <td className="px-3 py-2.5 text-slate-700">{formatDate(h.effectiveDate) || "—"}</td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {labelOfOptions(SALARY_ENTRY_TYPE_OPTIONS, h.entryType)}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{money(h.amount)}</td>
                    <td className="px-3 py-2.5">
                      {h._delta == null ? (
                        <span className="text-slate-300">—</span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium ${
                            h._delta >= 0 ? "text-green-600" : "text-red-600"
                          }`}
                        >
                          <TrendingUp size={12} />
                          {h._delta >= 0 ? "+" : ""}
                          {Number(h._delta).toLocaleString()}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-500">{h.note || "—"}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex justify-end gap-1">
                        {can("employees", "edit") && (
                          <>
                            <button
                              title="Edit"
                              onClick={() => {
                                setEditingEntry(h);
                                setFormOpen(true);
                              }}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              title="Delete"
                              onClick={() => setDeleteEntry(h)}
                              className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {history.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-10 text-center text-slate-400">
                      No salary records yet. Add the stipend or starting salary to begin.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / edit salary entry */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4">
          <div className="my-8 w-full max-w-xl rounded-xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                {editingEntry ? "Edit salary entry" : "Add salary / increment"}
              </h3>
              <button
                onClick={() => {
                  setFormOpen(false);
                  setEditingEntry(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>
            <p className="mb-4 text-sm text-slate-500">For {employee.fullName}</p>
            <EntityForm
              fields={entryFields}
              initialData={editingEntry ?? { entryType: "increment" }}
              submitting={busy}
              submitLabel={editingEntry ? "Save changes" : "Add entry"}
              onSubmit={saveEntry}
              onCancel={() => {
                setFormOpen(false);
                setEditingEntry(null);
              }}
            />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirming}
        title="Archive employee?"
        message={`"${employee.fullName}" will be moved to Archived.`}
        confirmLabel="Archive"
        danger
        onConfirm={archive}
        onCancel={() => setConfirming(false)}
      />

      <ConfirmDialog
        open={!!deleteEntry}
        title="Delete salary entry?"
        message="This salary record will be permanently removed and the current salary recalculated."
        confirmLabel="Delete"
        danger
        onConfirm={doDeleteEntry}
        onCancel={() => setDeleteEntry(null)}
      />
    </div>
  );
}

function Value({ field, value }) {
  if (field.type === "boolean") return <BoolBadge value={!!value} />;
  if (value == null || value === "") return <span className="text-slate-300">—</span>;
  if (field.type === "select") return field.options?.find((o) => o.value === value)?.label ?? value;
  if (field.type === "date") return formatDate(value);
  if (field.type === "number")
    return field.sensitive ? money(value) : Number(value).toLocaleString();
  if (field.type === "email")
    return (
      <a href={`mailto:${value}`} className="text-indigo-600 hover:underline">
        {value}
      </a>
    );
  return <span className="whitespace-pre-wrap">{String(value)}</span>;
}

const labelOf = (fields, key, value) =>
  fields.find((f) => f.key === key)?.options?.find((o) => o.value === value)?.label ?? value ?? "";
const labelOfOptions = (options, value) =>
  options.find((o) => o.value === value)?.label ?? value ?? "—";

const Back = () => (
  <Link to="/employees" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
    <ArrowLeft size={15} /> Back to Employees
  </Link>
);
