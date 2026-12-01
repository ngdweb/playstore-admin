import { useEffect, useState } from "react";
import { Link2, ExternalLink, Copy, Trash2, RefreshCw } from "lucide-react";
import { listCompareLinks, deleteCompareLink } from "../lib/compareLinks";
import { useToast } from "../context/ToastContext";
import { formatDate } from "../lib/dates";
import Spinner from "../components/Spinner";
import ConfirmDialog from "../components/ConfirmDialog";

// Admin-only list of saved compare links (the shareable "Open selected" snapshots).
// Open a link, copy its URL to share, or delete ones no longer needed.
export default function LinksList() {
  const toast = useToast();
  const [links, setLinks] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = async () => {
    try {
      setLinks(await listCompareLinks());
    } catch {
      setLinks([]);
      toast.error("Couldn’t load links");
    }
  };
  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openLink = (id) => window.open(`/apps/compare/${id}`, "_blank");
  const copyLink = async (id) => {
    const url = `${window.location.origin}/apps/compare/${id}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn’t copy the link");
    }
  };
  const doDelete = async () => {
    const t = deleteTarget;
    setDeleteTarget(null);
    try {
      await deleteCompareLink(t.id);
      setLinks((ls) => ls.filter((l) => l.id !== t.id));
      toast.success("Link deleted");
    } catch {
      toast.error("Couldn’t delete the link");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Links</h1>
          <p className="text-sm text-slate-500">
            Saved compare links. Open one, copy its URL to share, or delete ones you no longer need.
          </p>
        </div>
        <button
          onClick={load}
          className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {links == null ? (
        <Spinner />
      ) : links.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-400">
          No links yet. Tick apps on Apps / NGD Apps / Portfolio and click “Open selected” to create one.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Apps</th>
                <th className="px-4 py-3">Created by</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {links.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">
                    <span className="inline-flex items-center gap-2">
                      <Link2 size={14} className="shrink-0 text-slate-400" />
                      {l.title || "Untitled"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{l.count ?? l.items?.length ?? 0}</td>
                  <td className="px-4 py-3 text-slate-500">{l.createdByName || "—"}</td>
                  <td className="px-4 py-3 text-slate-500">
                    {l.createdAt ? formatDate(l.createdAt) : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <IconBtn title="Open" onClick={() => openLink(l.id)}>
                        <ExternalLink size={15} />
                      </IconBtn>
                      <IconBtn title="Copy link" onClick={() => copyLink(l.id)}>
                        <Copy size={15} />
                      </IconBtn>
                      <IconBtn title="Delete" danger onClick={() => setDeleteTarget(l)}>
                        <Trash2 size={15} />
                      </IconBtn>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete this link?"
        message={
          deleteTarget
            ? `"${deleteTarget.title}" will be permanently deleted. Anyone you shared it with will no longer be able to open it.`
            : ""
        }
        confirmLabel="Delete"
        danger
        onConfirm={doDelete}
        onCancel={() => setDeleteTarget(null)}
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
