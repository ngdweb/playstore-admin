import { useMemo, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Pencil, Archive, Plus } from "lucide-react";
import { ACCOUNT_FIELDS } from "../config/accountFields";
import { APP_FIELDS } from "../config/appFields";
import { useData } from "../context/DataContext";
import { usePermissions } from "../hooks/usePermissions";
import { useToast } from "../context/ToastContext";
import { setStatus, archiveAccountWithApps } from "../lib/firestoreHelpers";
import { BoolBadge } from "../components/Badge";
import DataTable from "../components/DataTable";
import ConfirmDialog from "../components/ConfirmDialog";

export default function AccountDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { accounts, apps, refresh } = useData();
  const { can, visibleFields, isFieldVisible } = usePermissions();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [appArchive, setAppArchive] = useState(null);

  const account = accounts.find((a) => a.id === id);
  const accountApps = useMemo(() => apps.filter((a) => a.accountId === id), [apps, id]);

  if (!account) {
    return (
      <div className="space-y-4">
        <BackLink />
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
          Account not found (it may be archived).
        </div>
      </div>
    );
  }

  const fields = ACCOUNT_FIELDS.filter((f) => isFieldVisible("accounts", f.key));
  const health =
    account.accountVerified && account.paymentVerified
      ? { color: "bg-green-500", label: "Both verified" }
      : account.accountVerified || account.paymentVerified
      ? { color: "bg-amber-500", label: "One verified" }
      : { color: "bg-red-500", label: "Neither verified" };

  const appColumns = visibleFields("apps", APP_FIELDS.filter((f) => f.inTable && f.key !== "accountId"));

  const archiveApp = async () => {
    const app = appArchive;
    setAppArchive(null);
    try {
      await setStatus("apps", app.id, app.appName, "archived");
      await refresh();
      toast.success("App archived");
    } catch {
      toast.error("Failed to archive app");
    }
  };

  const confirmArchive = async (alsoApps) => {
    setConfirming(false);
    try {
      if (alsoApps && accountApps.length) {
        await archiveAccountWithApps(account.id, account.accountName, accountApps);
      } else {
        await setStatus("accounts", account.id, account.accountName, "archived");
      }
      await refresh();
      toast.success("Account archived");
      navigate("/accounts");
    } catch {
      toast.error("Failed to archive");
    }
  };

  return (
    <div className="space-y-6">
      <BackLink />

      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className={`h-3 w-3 rounded-full ${health.color}`} title={health.label} />
          <h1 className="text-2xl font-semibold text-slate-900">{account.accountName}</h1>
        </div>
        <div className="flex gap-2">
          {can("accounts", "edit") && (
            <button
              onClick={() => navigate(`/accounts/${id}/edit`)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <Pencil size={15} /> Edit
            </button>
          )}
          {can("accounts", "archive") && (
            <button
              onClick={() => setConfirming(true)}
              className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              <Archive size={15} /> Archive
            </button>
          )}
        </div>
      </div>

      {/* Detail card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
          {fields.map((f) => (
            <div key={f.key} className="flex justify-between gap-4 border-b border-slate-50 py-1.5">
              <dt className="text-sm text-slate-500">{f.label}</dt>
              <dd className="text-right text-sm font-medium text-slate-800">
                <DetailValue field={f} value={account[f.key]} />
              </dd>
            </div>
          ))}
          <div className="flex justify-between gap-4 border-b border-slate-50 py-1.5">
            <dt className="text-sm text-slate-500">Last Updated By</dt>
            <dd className="text-right text-sm font-medium text-slate-800">
              {account.updatedByName || account.createdByName || <span className="text-slate-300">—</span>}
            </dd>
          </div>
        </dl>
      </div>

      {/* Apps for this account */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Apps <span className="text-sm font-normal text-slate-400">({accountApps.length})</span>
          </h2>
          {can("apps", "create") && (
            <button
              onClick={() => navigate(`/apps/new?accountId=${id}&from=/accounts/${id}`)}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Plus size={16} /> Add App
            </button>
          )}
        </div>
        <DataTable
          columns={appColumns}
          rows={accountApps}
          onRowClick={(r) => navigate(`/apps/${r.id}`)}
          emptyMessage="No apps for this account yet."
          actions={(r) => (
            <>
              {can("apps", "edit") && (
                <button
                  title="Edit app"
                  onClick={() => navigate(`/apps/${r.id}/edit?from=/accounts/${id}`)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <Pencil size={15} />
                </button>
              )}
              {can("apps", "archive") && (
                <button
                  title="Archive app"
                  onClick={() => setAppArchive(r)}
                  className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                >
                  <Archive size={15} />
                </button>
              )}
            </>
          )}
        />
      </div>

      <ConfirmDialog
        open={confirming}
        title="Archive account?"
        message={`"${account.accountName}" will be moved to Archived.`}
        confirmLabel="Archive"
        danger
        checkbox={
          accountApps.length
            ? { label: `Also archive its ${accountApps.length} active app(s)`, defaultChecked: true }
            : undefined
        }
        onConfirm={confirmArchive}
        onCancel={() => setConfirming(false)}
      />

      <ConfirmDialog
        open={!!appArchive}
        title="Archive app?"
        message={appArchive ? `"${appArchive.appName}" will be moved to Archived.` : ""}
        confirmLabel="Archive"
        danger
        onConfirm={archiveApp}
        onCancel={() => setAppArchive(null)}
      />
    </div>
  );
}

function DetailValue({ field, value }) {
  if (field.type === "boolean") return <BoolBadge value={!!value} />;
  if (!value) return <span className="text-slate-300">—</span>;
  if (field.type === "url" || (field.type === "text" && String(value).startsWith("http")))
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
    <Link to="/accounts" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
      <ArrowLeft size={15} /> Back to Accounts
    </Link>
  );
}
