import { useState } from "react";
import { useParams, useNavigate, Link, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { APP_FIELDS } from "../config/appFields";
import { useData } from "../context/DataContext";
import { usePermissions } from "../hooks/usePermissions";
import { useToast } from "../context/ToastContext";
import { createEntity, updateEntity } from "../lib/firestoreHelpers";
import EntityForm from "../components/EntityForm";
import ConfirmDialog from "../components/ConfirmDialog";

export default function AppForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { accounts, apps, refresh } = useData();
  const { visibleFields } = usePermissions();
  const toast = useToast();

  const existing = isEdit ? apps.find((a) => a.id === id) : null;
  const [busy, setBusy] = useState(false);
  const [dupWarning, setDupWarning] = useState(null);

  const fields = visibleFields("apps", APP_FIELDS);

  // Pre-select account when arriving from an account detail page.
  const preAccountId = searchParams.get("accountId");
  const initialData = existing ?? { type: "app", ...(preAccountId ? { accountId: preAccountId } : {}) };

  // `from` lets the caller (e.g. the account detail screen) say where to return to.
  const from = searchParams.get("from");
  const returnTo = from || (isEdit ? `/apps/${id}` : "/apps");
  const backLabel = from?.startsWith("/accounts") ? "Back to Account" : "Back to Apps";

  const save = async (data, skipDupCheck = false) => {
    // --- Hard blocks: these mean it's genuinely the same app ---------------
    // 1. Same app name under the same account.
    const nameKey = norm(data.appName);
    if (nameKey && data.accountId) {
      const clash = apps.find(
        (a) => a.id !== id && a.accountId === data.accountId && norm(a.appName) === nameKey
      );
      if (clash) {
        toast.error(`"${clash.appName}" already exists under this account.`);
        return;
      }
    }
    // 2. Same store URL anywhere — one listing can only be one app.
    const urlKey = norm(data.appUrl);
    if (urlKey) {
      const clash = apps.find((a) => a.id !== id && norm(a.appUrl) === urlKey);
      if (clash) {
        toast.error(`That App URL is already used by "${clash.appName}".`);
        return;
      }
    }

    // --- Soft warning: same name under a DIFFERENT account is legitimate
    // (e.g. the same app published on both an Android and an iOS account).
    if (!skipDupCheck && nameKey) {
      const other = apps.find(
        (a) => a.id !== id && a.accountId !== data.accountId && norm(a.appName) === nameKey
      );
      if (other) {
        setDupWarning({
          data,
          message: `An app named "${other.appName}" already exists under "${other.accountName}". Save anyway?`,
        });
        return;
      }
    }

    if (!skipDupCheck && data.admobAccount) {
      const clash = apps.find(
        (a) => a.id !== id && a.admobAccount && a.admobAccount === data.admobAccount
      );
      if (clash) {
        setDupWarning({
          data,
          message: `AdMob Account "${data.admobAccount}" already exists on "${clash.appName}". Save anyway?`,
        });
        return;
      }
    }

    setBusy(true);
    try {
      if (isEdit) {
        await updateEntity("apps", id, data, existing, data.appName ?? existing.appName);
        toast.success("App updated");
      } else {
        await createEntity("apps", data, data.appName);
        toast.success("App created");
      }
      await refresh();
      navigate(returnTo);
    } catch {
      toast.error("Failed to save app");
      setBusy(false);
    }
  };

  if (isEdit && !existing) {
    return (
      <div className="space-y-4">
        <Back to={returnTo} label={backLabel} />
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
          App not found.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Back to={returnTo} label={backLabel} />
      <h1 className="text-2xl font-semibold text-slate-900">{isEdit ? "Edit App" : "New App"}</h1>
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <EntityForm
          fields={fields}
          initialData={initialData}
          accounts={accounts}
          submitting={busy}
          submitLabel={isEdit ? "Save changes" : "Create app"}
          onSubmit={(data) => save(data)}
          onCancel={() => navigate(returnTo)}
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

const Back = ({ to = "/apps", label = "Back to Apps" }) => (
  <Link to={to} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
    <ArrowLeft size={15} /> {label}
  </Link>
);
