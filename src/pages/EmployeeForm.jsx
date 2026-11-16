import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { EMPLOYEE_FIELDS } from "../config/employeeFields";
import { useData } from "../context/DataContext";
import { usePermissions } from "../hooks/usePermissions";
import { useToast } from "../context/ToastContext";
import { createEntity, updateEmployee } from "../lib/firestoreHelpers";
import EntityForm from "../components/EntityForm";

export default function EmployeeForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { employees, refresh } = useData();
  const { visibleFields } = usePermissions();
  const toast = useToast();

  const existing = isEdit ? employees.find((e) => e.id === id) : null;
  const [busy, setBusy] = useState(false);

  const fields = visibleFields("employees", EMPLOYEE_FIELDS);

  const save = async (data) => {
    setBusy(true);
    try {
      if (isEdit) {
        await updateEmployee(id, data, existing);
        toast.success("Employee updated");
        await refresh();
        navigate(`/employees/${id}`);
      } else {
        const newId = await createEntity("employees", data, data.fullName);
        toast.success("Employee added");
        await refresh();
        navigate(`/employees/${newId}`);
      }
    } catch {
      toast.error("Failed to save employee");
      setBusy(false);
    }
  };

  if (isEdit && !existing) {
    return (
      <div className="space-y-4">
        <Back />
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
          Employee not found.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Back />
      <h1 className="text-2xl font-semibold text-slate-900">
        {isEdit ? "Edit Employee" : "New Employee"}
      </h1>
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <EntityForm
          fields={fields}
          initialData={existing ?? { employeeStatus: "active" }}
          submitting={busy}
          submitLabel={isEdit ? "Save changes" : "Create employee"}
          onSubmit={save}
          onCancel={() => navigate(isEdit ? `/employees/${id}` : "/employees")}
        />
      </div>
    </div>
  );
}

const Back = () => (
  <Link to="/employees" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
    <ArrowLeft size={15} /> Back to Employees
  </Link>
);
