import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { CLIENT_FIELDS } from "../config/clientFields";
import { useData } from "../context/DataContext";
import { usePermissions } from "../hooks/usePermissions";
import { useToast } from "../context/ToastContext";
import { createEntity, updateClient } from "../lib/firestoreHelpers";
import EntityForm from "../components/EntityForm";

export default function ClientForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { clients, refresh } = useData();
  const { visibleFields } = usePermissions();
  const toast = useToast();

  const existing = isEdit ? clients.find((c) => c.id === id) : null;
  const [busy, setBusy] = useState(false);

  const fields = visibleFields("clients", CLIENT_FIELDS);

  const save = async (raw) => {
    // The Country field is hidden for Indian clients, so stamp it here — the
    // stored record stays complete for addresses, invoices and the list column.
    const data =
      raw.clientRegion === "indian" ? { ...raw, country: "India" } : raw;

    setBusy(true);
    try {
      if (isEdit) {
        await updateClient(id, data, existing);
        toast.success("Client updated");
        await refresh();
        navigate(`/clients/${id}`);
      } else {
        const newId = await createEntity("clients", data, data.name);
        toast.success("Client created");
        await refresh();
        navigate(`/clients/${newId}`);
      }
    } catch {
      toast.error("Failed to save client");
      setBusy(false);
    }
  };

  if (isEdit && !existing) {
    return (
      <div className="space-y-4">
        <Back />
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
          Client not found.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Back />
      <h1 className="text-2xl font-semibold text-slate-900">{isEdit ? "Edit Client" : "New Client"}</h1>
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <EntityForm
          fields={fields}
          initialData={existing ?? {}}
          submitting={busy}
          submitLabel={isEdit ? "Save changes" : "Create client"}
          onSubmit={save}
          onCancel={() => navigate(isEdit ? `/clients/${id}` : "/clients")}
        />
      </div>
    </div>
  );
}

const Back = () => (
  <Link to="/clients" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
    <ArrowLeft size={15} /> Back to Clients
  </Link>
);
