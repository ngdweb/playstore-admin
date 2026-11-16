import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { ACCOUNT_FIELDS } from "../config/accountFields";
import { useData } from "../context/DataContext";
import { usePermissions } from "../hooks/usePermissions";
import { useToast } from "../context/ToastContext";
import { createEntity, updateAccount } from "../lib/firestoreHelpers";
import EntityForm from "../components/EntityForm";
import ConfirmDialog from "../components/ConfirmDialog";

export default function AccountForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { accounts, refresh } = useData();
  const { visibleFields } = usePermissions();
  const toast = useToast();

  const existing = isEdit ? accounts.find((a) => a.id === id) : null;
  const [busy, setBusy] = useState(false);
  const [dupWarning, setDupWarning] = useState(null); // { data, message }

  const fields = visibleFields("accounts", ACCOUNT_FIELDS);

  const save = async (data, skipDupCheck = false) => {
    // Hard block: account names must be unique (case-insensitive). Always enforced,
    // even via "Save anyway", since a duplicate name means a duplicate record.
    const nameKey = norm(data.accountName);
    if (nameKey) {
      const clash = accounts.find((a) => a.id !== id && norm(a.accountName) === nameKey);
      if (clash) {
        toast.error(`An account named "${clash.accountName}" already exists.`);
        return;
      }
    }

    // Non-blocking duplicate warning on createdEmail.
    if (!skipDupCheck && data.createdEmail) {
      const clash = accounts.find(
        (a) => a.id !== id && a.createdEmail && a.createdEmail === data.createdEmail
      );
      if (clash) {
        setDupWarning({
          data,
          message: `Created Email "${data.createdEmail}" already exists on "${clash.accountName}". Save anyway?`,
        });
        return;
      }
    }

    setBusy(true);
    try {
      if (isEdit) {
        await updateAccount(id, data, existing);
        toast.success("Account updated");
      } else {
        await createEntity("accounts", data, data.accountName);
        toast.success("Account created");
      }
      await refresh();
      navigate(isEdit ? `/accounts/${id}` : "/accounts");
    } catch {
      toast.error("Failed to save account");
      setBusy(false);
    }
  };

  if (isEdit && !existing) {
    return (
      <div className="space-y-4">
        <Back />
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
          Account not found.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Back />
      <h1 className="text-2xl font-semibold text-slate-900">
        {isEdit ? "Edit Account" : "New Account"}
      </h1>
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <EntityForm
          fields={fields}
          initialData={existing ?? {}}
          submitting={busy}
          submitLabel={isEdit ? "Save changes" : "Create account"}
          onSubmit={(data) => save(data)}
          onCancel={() => navigate(isEdit ? `/accounts/${id}` : "/accounts")}
        />
      </div>

      <ConfirmDialog
        open={!!dupWarning}
        title="⚠ Possible duplicate"
        message={dupWarning?.message}
        confirmLabel="Save anyway"
        onConfirm={() => {
          const d = dupWarning.data;
          setDupWarning(null);
          save(d, true);
        }}
        onCancel={() => setDupWarning(null)}
      />
    </div>
  );
}

// Case-insensitive, whitespace-tolerant key used for duplicate detection.
const norm = (v) => String(v ?? "").trim().toLowerCase();

const Back = () => (
  <Link to="/accounts" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
    <ArrowLeft size={15} /> Back to Accounts
  </Link>
);
