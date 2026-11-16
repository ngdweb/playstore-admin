import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Pencil, Archive } from "lucide-react";
import { CLIENT_FIELDS } from "../config/clientFields";
import { useData } from "../context/DataContext";
import { usePermissions } from "../hooks/usePermissions";
import { useToast } from "../context/ToastContext";
import { setStatus } from "../lib/firestoreHelpers";
import { formatDate } from "../lib/dates";
import ConfirmDialog from "../components/ConfirmDialog";

export default function ClientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { clients, refresh } = useData();
  const { can, isFieldVisible } = usePermissions();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);

  const client = clients.find((c) => c.id === id);

  if (!client) {
    return (
      <div className="space-y-4">
        <BackLink />
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
          Client not found (it may be archived).
        </div>
      </div>
    );
  }

  // Only show fields that are permitted AND filled, so region-specific rows
  // (GST/PAN vs Tax ID) don't appear as empty "—" lines on the wrong client.
  const fields = CLIENT_FIELDS.filter(
    (f) => isFieldVisible("clients", f.key) && client[f.key] != null && client[f.key] !== ""
  );

  const confirmArchive = async () => {
    setConfirming(false);
    try {
      await setStatus("clients", client.id, client.name, "archived");
      await refresh();
      toast.success("Client archived");
      navigate("/clients");
    } catch {
      toast.error("Failed to archive");
    }
  };

  return (
    <div className="space-y-6">
      <BackLink />

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{client.name}</h1>
          {client.company && <p className="text-sm text-slate-500">{client.company}</p>}
        </div>
        <div className="flex gap-2">
          {can("clients", "edit") && (
            <button
              onClick={() => navigate(`/clients/${id}/edit`)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <Pencil size={15} /> Edit
            </button>
          )}
          {can("clients", "archive") && (
            <button
              onClick={() => setConfirming(true)}
              className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              <Archive size={15} /> Archive
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
          {fields.map((f) => (
            <div key={f.key} className="flex justify-between gap-4 border-b border-slate-50 py-1.5">
              <dt className="text-sm text-slate-500">{f.label}</dt>
              <dd className="text-right text-sm font-medium text-slate-800">
                <DetailValue field={f} value={client[f.key]} />
              </dd>
            </div>
          ))}
          <div className="flex justify-between gap-4 border-b border-slate-50 py-1.5">
            <dt className="text-sm text-slate-500">Last Updated By</dt>
            <dd className="text-right text-sm font-medium text-slate-800">
              {client.updatedByName || client.createdByName || <span className="text-slate-300">—</span>}
            </dd>
          </div>
        </dl>
      </div>

      <ConfirmDialog
        open={confirming}
        title="Archive client?"
        message={`"${client.name}" will be moved to Archived.`}
        confirmLabel="Archive"
        danger
        onConfirm={confirmArchive}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}

function DetailValue({ field, value }) {
  if (!value && value !== 0) return <span className="text-slate-300">—</span>;
  if (field.type === "select")
    return field.options?.find((o) => o.value === value)?.label ?? value;
  if (field.type === "date") return formatDate(value);
  if (field.type === "url")
    return (
      <a href={value} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline">
        {value}
      </a>
    );
  if (field.type === "email")
    return (
      <a href={`mailto:${value}`} className="text-indigo-600 hover:underline">
        {value}
      </a>
    );
  return String(value);
}

function BackLink() {
  return (
    <Link to="/clients" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
      <ArrowLeft size={15} /> Back to Clients
    </Link>
  );
}
