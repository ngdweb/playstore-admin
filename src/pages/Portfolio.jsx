import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, getDocs, query, where } from "firebase/firestore";
import {
  ExternalLink,
  Search,
  Smartphone,
  Apple,
  Globe,
  Plus,
  Pencil,
  Trash2,
  X,
  Download,
  Gamepad2,
} from "lucide-react";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { usePermissions } from "../hooks/usePermissions";
import { useToast } from "../context/ToastContext";
import { PORTFOLIO_APP_FIELDS, PORTFOLIO_TECH_OPTIONS, PORTFOLIO_TYPE_OPTIONS } from "../config/portfolioAppFields";
import { APP_PLATFORM_OPTIONS } from "../config/appFields";
import { createEntity, updateEntity, deleteEntity } from "../lib/firestoreHelpers";
import { exportText } from "../lib/exportText";
import { openCompare } from "../lib/compareLinks";
import { StatusBadge } from "../components/Badge";
import Spinner from "../components/Spinner";
import EntityForm from "../components/EntityForm";
import ConfirmDialog from "../components/ConfirmDialog";
import AppIcon from "../components/AppIcon";
import SelectCircle from "../components/SelectCircle";

const PLATFORMS = [
  { value: "all", label: "All" },
  { value: "android", label: "Android" },
  { value: "ios", label: "Apple" },
  { value: "website", label: "Web" },
];

const TYPES = [
  { value: "all", label: "All" },
  { value: "own", label: "Account" },
  { value: "client", label: "Client" },
];

// App / Game / Website category pills (the `type` field), with an "All" option.
const CATEGORIES = [{ value: "all", label: "All" }, ...PORTFOLIO_TYPE_OPTIONS];

// The two sources store `platform` against different option lists — account apps
// use APP_PLATFORM_OPTIONS, client apps the wider PORTFOLIO_TECH_OPTIONS — so the
// card looks the value up in both. Overlapping values (flutter, react) agree.
const PLATFORM_LABELS = new Map(
  [...APP_PLATFORM_OPTIONS, ...PORTFOLIO_TECH_OPTIONS].map((o) => [o.value, o.label])
);
const platformLabel = (value) => (value ? PLATFORM_LABELS.get(value) ?? value : null);

export default function Portfolio() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { isAdmin, can } = usePermissions();
  const { apps: cachedApps, loading: cacheLoading } = useData();
  const toast = useToast();
  const uid = profile?.id;
  // Admins manage every client app; a sub-user granted portfolio.create may add
  // their own, and portfolio.edit may change the ones shared with them. Deleting
  // stays with admins — it's a hard delete with no archive to undo it.
  const canAdd = isAdmin || can("portfolio", "create");
  const canEdit = isAdmin || can("portfolio", "edit");

  const [ownAccountApps, setOwnAccountApps] = useState(null); // sub-user account apps
  const [clientApps, setClientApps] = useState(null); // standalone portfolio apps
  const [search, setSearch] = useState("");
  const [platform, setPlatform] = useState("all");
  const [kind, setKind] = useState("all");
  const [cat, setCat] = useState("all"); // App / Game / Website (the `type` field)
  const [accountId, setAccountId] = useState("all");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null); // client app being edited, or null = new
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [selected, setSelected] = useState(() => new Set()); // `${_kind}-${id}` keys ticked for "Open selected"

  const selKey = (a) => `${a._kind}-${a.id}`;
  const toggleSelect = (key) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  // Create a shareable compare link for the ticked cards and open it in a new tab.
  // Account apps render the app header; client entries render their portfolio one.
  const openSelected = () => {
    const items = rows
      .filter((a) => selected.has(selKey(a)))
      .map((a) => ({ kind: a._kind === "client" ? "portfolio" : "app", data: a }));
    if (items.length === 0) return;
    setSelected(new Set());
    openCompare(items, navigate, () => toast.error("Couldn’t create the compare link"));
  };

  // Sub-user's account apps come via the security rule (portfolioUserIds).
  useEffect(() => {
    if (isAdmin || !uid) return;
    (async () => {
      try {
        const snap = await getDocs(
          query(collection(db, "apps"), where("portfolioUserIds", "array-contains", uid))
        );
        setOwnAccountApps(
          snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((a) => a.status === "active")
        );
      } catch {
        setOwnAccountApps([]);
      }
    })();
  }, [isAdmin, uid]);

  // Client apps: admin sees all active; a sub-user sees only their assigned ones.
  const loadClientApps = useCallback(async () => {
    if (!uid) return;
    try {
      const q = isAdmin
        ? query(collection(db, "portfolioApps"), where("status", "==", "active"))
        : query(collection(db, "portfolioApps"), where("portfolioUserIds", "array-contains", uid));
      const snap = await getDocs(q);
      setClientApps(
        snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((a) => a.status === "active")
      );
    } catch {
      setClientApps([]);
    }
  }, [isAdmin, uid]);

  useEffect(() => {
    loadClientApps();
  }, [loadClientApps]);

  const accountApps = isAdmin ? cachedApps : ownAccountApps ?? [];
  const loading = isAdmin
    ? cacheLoading || clientApps == null
    : ownAccountApps == null || clientApps == null;

  const merged = useMemo(
    () => [
      ...accountApps.map((a) => ({ ...a, _kind: "own", _subtitle: a.accountName })),
      ...(clientApps ?? []).map((a) => ({ ...a, _kind: "client", _subtitle: a.clientName })),
    ],
    [accountApps, clientApps]
  );

  // Account options are derived from the loaded rows, so the dropdown works even
  // for sub-users who can't read the full accounts collection.
  const accountOptions = useMemo(() => {
    const m = new Map();
    for (const a of merged) {
      if (a._kind === "own" && a.accountId && !m.has(a.accountId)) {
        m.set(a.accountId, a.accountName || "Unnamed account");
      }
    }
    return [...m.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((x, y) => x.label.localeCompare(y.label));
  }, [merged]);

  const rows = useMemo(() => {
    let out = merged;
    if (kind !== "all") out = out.filter((a) => a._kind === kind);
    // Category = the App / Game / Website `type`; missing values count as "app".
    if (cat !== "all") out = out.filter((a) => (a.type || "app") === cat);
    // Selecting an account narrows to that account's apps (client apps have none).
    if (accountId !== "all") out = out.filter((a) => a.accountId === accountId);
    if (platform === "website") out = out.filter((a) => a.type === "website");
    else if (platform !== "all")
      out = out.filter((a) => a.storeType === platform && a.type !== "website");
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      out = out.filter(
        (a) =>
          String(a.appName ?? "").toLowerCase().includes(q) ||
          String(a._subtitle ?? "").toLowerCase().includes(q)
      );
    }
    return [...out].sort((a, b) => String(a.appName ?? "").localeCompare(String(b.appName ?? "")));
  }, [merged, platform, search, kind, cat, accountId]);


  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (app) => {
    setEditing(app);
    setFormOpen(true);
  };
  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  const saveClient = async (data) => {
    setBusy(true);
    try {
      if (editing) {
        await updateEntity("portfolioApps", editing.id, data, editing, data.appName);
        toast.success("Client app updated");
      } else {
        // A sub-user's Portfolio only reads apps assigned to them, so stamp the
        // creator into portfolioUserIds — otherwise they'd add an app and not
        // see it. Admins read the whole collection and assign users from Users.
        await createEntity(
          "portfolioApps",
          isAdmin ? data : { ...data, portfolioUserIds: [uid] },
          data.appName
        );
        toast.success("Client app added");
      }
      await loadClientApps();
      closeForm();
    } catch {
      toast.error("Failed to save client app");
    } finally {
      setBusy(false);
    }
  };

  // Exports what's on screen — the filters and search above apply, so "export"
  // after narrowing to Android or to one account gives just those apps.
  const exportList = () => {
    if (rows.length === 0) {
      toast.error("Nothing to export");
      return;
    }
    exportText(
      rows.map((a) => `${a.appName || "Untitled"} - ${a.appUrl || "(no URL)"}`),
      "portfolio"
    );
  };

  const doDelete = async () => {
    const t = deleteTarget;
    setDeleteTarget(null);
    try {
      await deleteEntity("portfolioApps", t.id, t.appName);
      await loadClientApps();
      toast.success("Client app deleted");
    } catch {
      toast.error("Failed to delete");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Portfolio</h1>
          <p className="text-sm text-slate-500">
            {isAdmin ? "All apps and your client work." : "Apps shared with you."}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={openSelected}
            disabled={selected.size === 0}
            title="Open a new tab showing each selected card's detail in its own box"
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium ${
              selected.size === 0
                ? "cursor-not-allowed border border-slate-200 text-slate-300"
                : "bg-indigo-600 text-white hover:bg-indigo-700"
            }`}
          >
            <ExternalLink size={15} /> Open selected{selected.size ? ` (${selected.size})` : ""}
          </button>
          <button
            onClick={exportList}
            title="Download the listed apps as a .txt file (name + URL)"
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            <Download size={15} /> Export TXT
          </button>
          {canAdd && (
            <button
              onClick={openAdd}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Plus size={16} /> Add client app
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <div className="relative">
          <Search size={15} className="absolute left-2.5 top-2.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search apps…"
            className="min-w-[200px] rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
        <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
          {PLATFORMS.map((p) => (
            <button
              key={p.value}
              onClick={() => setPlatform(p.value)}
              className={`rounded-md px-3 py-1 text-sm font-medium ${
                platform === p.value ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
          {TYPES.map((t) => (
            <button
              key={t.value}
              onClick={() => setKind(t.value)}
              className={`rounded-md px-3 py-1 text-sm font-medium ${
                kind === t.value ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
          {CATEGORIES.map((c) => (
            <button
              key={c.value}
              onClick={() => setCat(c.value)}
              className={`rounded-md px-3 py-1 text-sm font-medium ${
                cat === c.value ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        {accountOptions.length > 0 && (
          <select
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="all">All accounts</option>
            {accountOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        )}
        <span className="ml-auto text-xs text-slate-500">
          {rows.length} app{rows.length === 1 ? "" : "s"}
        </span>
      </div>

      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-400">
          {canAdd
            ? "No apps yet. Add a client app to start your portfolio."
            : "No apps have been shared with you yet."}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((a) => (
            <div
              key={`${a._kind}-${a.id}`}
              className={`flex flex-col rounded-xl border bg-white p-4 ${
                selected.has(selKey(a)) ? "border-indigo-400 ring-1 ring-indigo-200" : "border-slate-200"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <AppIcon info={{ icon: a.iconUrl }} size={40} />
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900">{a.appName}</div>
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs text-slate-400">{a._subtitle || "—"}</span>
                      {a._kind === "client" && (
                        <span className="rounded-full bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-600">
                          Client
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <PlatformBadge item={a} />
                  <SelectCircle
                    selected={selected.has(selKey(a))}
                    onToggle={() => toggleSelect(selKey(a))}
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <StatusBadge value={a.appStatus} />
                {/* Website already shows as the "Web" badge above, so Game is the
                    only type that would otherwise be invisible on the card. */}
                {a.type === "game" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-700">
                    <Gamepad2 size={12} /> Game
                  </span>
                )}
                {platformLabel(a.platform) && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                    {platformLabel(a.platform)}
                  </span>
                )}
                {a.appVersion && (
                  <span className="ml-auto text-xs text-slate-400">v{a.appVersion}</span>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between">
                {a.appUrl ? (
                  <a
                    href={a.appUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline"
                  >
                    {a.type === "website" ? "Open website" : "Open store listing"} <ExternalLink size={13} />
                  </a>
                ) : (
                  <span />
                )}
                {a._kind === "client" && (canEdit || isAdmin) && (
                  <div className="flex gap-1">
                    {canEdit && (
                      <button
                        title="Edit"
                        onClick={() => openEdit(a)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                      >
                        <Pencil size={14} />
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        title="Delete"
                        onClick={() => setDeleteTarget(a)}
                        className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / edit client app modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4">
          <div className="my-8 w-full max-w-2xl rounded-xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                {editing ? "Edit client app" : "Add client app"}
              </h3>
              <button onClick={closeForm} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            {!editing && (
              <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
                {isAdmin
                  ? "After adding, assign this app to users from Users → edit a user → “Client / portfolio apps”."
                  : "This app is added to your own Portfolio. Ask an admin to share it with other users, or to edit or remove it later."}
              </p>
            )}
            <EntityForm
              fields={PORTFOLIO_APP_FIELDS}
              initialData={editing ? { ...editing, type: editing.type || "app" } : { type: "app" }}
              accounts={[]}
              submitting={busy}
              submitLabel={editing ? "Save changes" : "Add app"}
              onSubmit={saveClient}
              onCancel={closeForm}
            />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete this client app?"
        message={
          deleteTarget
            ? `"${deleteTarget.appName}" will be permanently deleted. This can't be undone.`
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

function PlatformBadge({ item }) {
  if (item.type === "website")
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
        <Globe size={12} /> Web
      </span>
    );
  if (item.storeType === "android")
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
        <Smartphone size={12} /> Android
      </span>
    );
  if (item.storeType === "ios")
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">
        <Apple size={12} /> Apple
      </span>
    );
  return <span className="shrink-0 text-xs text-slate-300">—</span>;
}
