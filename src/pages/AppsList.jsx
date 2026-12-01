import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Pencil,
  Archive,
  RotateCcw,
  Download,
  ArrowUpDown,
  ExternalLink,
  Smartphone,
  Apple,
} from "lucide-react";
import { APP_FIELDS, APP_STATUS_OPTIONS, APP_PLATFORM_OPTIONS, APP_TYPE_OPTIONS } from "../config/appFields";
import { STORE_OPTIONS } from "../config/accountFields";
import { useData } from "../context/DataContext";
import { usePermissions } from "../hooks/usePermissions";
import { useToast } from "../context/ToastContext";
import { applyFilters, distinct } from "../lib/filters";
import { exportCsv } from "../lib/exportCsv";
import { openCompare } from "../lib/compareLinks";
import { setStatus } from "../lib/firestoreHelpers";
import FilterBar from "../components/FilterBar";
import ConfirmDialog from "../components/ConfirmDialog";
import AppIcon from "../components/AppIcon";
import Spinner from "../components/Spinner";
import SelectCircle from "../components/SelectCircle";
import { StatusBadge } from "../components/Badge";

const SORT_OPTIONS = [
  { value: "appName", label: "App Name" },
  { value: "appCreation", label: "App Creation" },
  { value: "appUpdate", label: "App Update" },
];

export default function AppsList() {
  const navigate = useNavigate();
  const { accounts, apps, archivedApps, loadArchived, archivedLoading, loading, refresh } = useData();
  const { can, isAdmin, visibleFields } = usePermissions();
  const toast = useToast();

  const [search, setSearch] = useState("");
  const [equals, setEquals] = useState({ status: "active" });
  const [ranges, setRanges] = useState({});
  const [sort, setSort] = useState({ key: "appName", dir: "asc" });
  const [confirmTarget, setConfirmTarget] = useState(null); // { row, action }
  const [selected, setSelected] = useState(() => new Set()); // ids ticked for "Open selected"

  const viewingArchived = equals.status === "archived";

  // Lazy-load archived data the first time the user switches to the Archived filter.
  useEffect(() => {
    if (viewingArchived && archivedApps == null) loadArchived();
  }, [viewingArchived, archivedApps, loadArchived]);

  const source = viewingArchived ? archivedApps ?? [] : apps;

  const columns = visibleFields("apps", APP_FIELDS.filter((f) => f.inTable));

  // `status` is applied by choosing the source array, so drop it from `equals`
  // before handing off to the in-memory filter engine.
  const filterEquals = useMemo(() => {
    const { status, ...rest } = equals; // eslint-disable-line no-unused-vars
    return rest;
  }, [equals]);

  const rows = useMemo(
    () =>
      applyFilters(
        // Apps created before the `type` field have no value; treat them as
        // "app" so every app is counted and filterable as either App or Game.
        source.map((a) => (a.type ? a : { ...a, type: "app" })),
        {
          search,
          searchKeys: ["appName", "appUrl", "admobAccount", "collaborationCompany"],
          equals: filterEquals,
          ranges,
          sort,
        }
      ),
    [source, search, filterEquals, ranges, sort]
  );


  const setFilter = (key, val) => {
    if (key === "appCreation" || key === "appUpdate") {
      setRanges((r) => ({ ...r, [key]: val }));
    } else {
      setEquals((e) => ({ ...e, [key]: val }));
    }
  };
  const clearAll = () => {
    setSearch("");
    setEquals({ status: "active" });
    setRanges({});
  };

  const toggleSelect = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Create a shareable compare link for the ticked apps and open it in a new tab.
  const openSelected = () => {
    const items = rows.filter((r) => selected.has(r.id)).map((r) => ({ kind: "app", data: r }));
    if (items.length === 0) return;
    setSelected(new Set());
    openCompare(items, navigate, () => toast.error("Couldn’t create the compare link"));
  };

  const doStatus = async () => {
    const { row, action } = confirmTarget;
    setConfirmTarget(null);
    try {
      await setStatus("apps", row.id, row.appName, action === "archive" ? "archived" : "active");
      await refresh();
      toast.success(action === "archive" ? "App archived" : "App restored");
    } catch {
      toast.error("Action failed");
    }
  };

  const filters = [
    {
      type: "select",
      key: "accountId",
      label: "Account",
      options: accounts.map((a) => ({ value: a.id, label: a.accountName })),
    },
    { type: "pills", key: "type", label: "Type", options: APP_TYPE_OPTIONS },
    { type: "select", key: "storeType", label: "Store", options: STORE_OPTIONS },
    { type: "select", key: "appStatus", label: "App Status", options: APP_STATUS_OPTIONS },
    { type: "select", key: "platform", label: "Platform", options: APP_PLATFORM_OPTIONS },
    {
      // Android-only field, so options come from the values actually present.
      type: "select",
      key: "sdkVersion",
      label: "SDK",
      options: distinct(source, "sdkVersion")
        .sort((a, b) => Number(a) - Number(b))
        .map((v) => ({ value: v, label: String(v) })),
    },
    { type: "boolean", key: "collaboration", label: "Collaboration" },
    {
      type: "select",
      key: "collaborationCountry",
      label: "Collab Country",
      options: distinct(source, "collaborationCountry").map((v) => ({ value: v, label: v })),
    },
    {
      type: "select",
      key: "collaborationCompany",
      label: "Collab Company",
      options: distinct(source, "collaborationCompany").map((v) => ({ value: v, label: v })),
    },
    {
      type: "select",
      key: "admobAccount",
      label: "AdMob",
      options: distinct(source, "admobAccount").map((v) => ({ value: v, label: v })),
    },
    { type: "dateRange", key: "appCreation", label: "App Creation" },
    { type: "dateRange", key: "appUpdate", label: "App Update" },
    // Archived records are admin-only, so sub-users don't get this filter at all.
    ...(isAdmin
      ? [
          {
            type: "select",
            key: "status",
            label: "Status",
            options: [
              { value: "active", label: "Active" },
              { value: "archived", label: "Archived" },
            ],
          },
        ]
      : []),
  ];

  const busy = loading || (viewingArchived && archivedLoading);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">Apps</h1>
        <div className="flex gap-2">
          <button
            onClick={openSelected}
            disabled={selected.size === 0}
            title="Open a new tab showing each selected app's detail in its own box"
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium ${
              selected.size === 0
                ? "cursor-not-allowed border border-slate-200 text-slate-300"
                : "bg-indigo-600 text-white hover:bg-indigo-700"
            }`}
          >
            <ExternalLink size={15} /> Open selected{selected.size ? ` (${selected.size})` : ""}
          </button>
          <button
            onClick={() => exportCsv(rows, columns, "apps")}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            <Download size={15} /> Export CSV
          </button>
          {can("apps", "create") && (
            <button
              onClick={() => navigate("/apps/new")}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Plus size={16} /> Add App
            </button>
          )}
        </div>
      </div>

      <FilterBar
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search app, URL, AdMob…"
        filters={filters}
        values={{ ...equals, ...ranges }}
        onChange={setFilter}
        onClear={clearAll}
        resultCount={rows.length}
        totalCount={source.length}
      />

      {/* Sort control (cards have no column headers) */}
      <div className="flex items-center justify-end gap-2">
        <ArrowUpDown size={14} className="text-slate-400" />
        <select
          value={sort.key}
          onChange={(e) => setSort((s) => ({ ...s, key: e.target.value }))}
          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <button
          onClick={() => setSort((s) => ({ ...s, dir: s.dir === "asc" ? "desc" : "asc" }))}
          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
          title={sort.dir === "asc" ? "Ascending" : "Descending"}
        >
          {sort.dir === "asc" ? "A→Z" : "Z→A"}
        </button>
      </div>

      {busy ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-400">
          {viewingArchived ? "No archived apps." : "No apps yet. + Add your first app."}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r) => (
            <AppCard
              key={r.id}
              app={r}
              viewingArchived={viewingArchived}
              can={can}
              selected={selected.has(r.id)}
              onToggleSelect={() => toggleSelect(r.id)}
              onOpen={() => navigate(`/apps/${r.id}`)}
              onEdit={() => navigate(`/apps/${r.id}/edit`)}
              onArchive={() => setConfirmTarget({ row: r, action: "archive" })}
              onRestore={() => setConfirmTarget({ row: r, action: "restore" })}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!confirmTarget}
        title={confirmTarget?.action === "archive" ? "Archive app?" : "Restore app?"}
        message={
          confirmTarget
            ? `"${confirmTarget.row.appName}" will be ${
                confirmTarget.action === "archive" ? "moved to Archived" : "restored to Active"
              }.`
            : ""
        }
        confirmLabel={confirmTarget?.action === "archive" ? "Archive" : "Restore"}
        danger={confirmTarget?.action === "archive"}
        onConfirm={doStatus}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}

function AppCard({ app, viewingArchived, can, selected, onToggleSelect, onOpen, onEdit, onArchive, onRestore }) {
  const platformLabel = APP_PLATFORM_OPTIONS.find((o) => o.value === app.platform)?.label;
  return (
    <div
      onClick={onOpen}
      className={`flex cursor-pointer flex-col rounded-xl border bg-white p-4 hover:border-indigo-300 ${
        selected ? "border-indigo-400 ring-1 ring-indigo-200" : "border-slate-200"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <AppIcon info={{ icon: app.iconUrl }} size={40} />
          <div className="min-w-0">
            <div className="truncate font-medium text-slate-900">{app.appName}</div>
            <div className="truncate text-xs text-slate-400">{app.accountName || "—"}</div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <StoreBadge storeType={app.storeType} />
          <SelectCircle
            selected={selected}
            onToggle={onToggleSelect}
            disabled={!!app.collaboration}
            title={app.collaboration ? "Collaboration apps can’t be selected" : undefined}
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <StatusBadge value={app.appStatus} />
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
            (app.type || "app") === "game"
              ? "bg-violet-100 text-violet-700"
              : "bg-sky-100 text-sky-700"
          }`}
        >
          {(app.type || "app") === "game" ? "Game" : "App"}
        </span>
        {platformLabel && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
            {platformLabel}
          </span>
        )}
        {app.collaboration && (
          <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-700">
            Collab
          </span>
        )}
        {app.appVersion && <span className="text-xs text-slate-400">v{app.appVersion}</span>}
      </div>

      <div className="mt-3 flex items-center justify-between">
        {app.appUrl ? (
          <a
            href={app.appUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline"
          >
            Open store listing <ExternalLink size={13} />
          </a>
        ) : (
          <span className="text-xs text-slate-300">No store URL</span>
        )}
        <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
          {!viewingArchived && can("apps", "edit") && (
            <IconBtn title="Edit" onClick={onEdit}>
              <Pencil size={15} />
            </IconBtn>
          )}
          {!viewingArchived && can("apps", "archive") && (
            <IconBtn title="Archive" danger onClick={onArchive}>
              <Archive size={15} />
            </IconBtn>
          )}
          {viewingArchived && can("apps", "archive") && (
            <IconBtn title="Restore" onClick={onRestore}>
              <RotateCcw size={15} />
            </IconBtn>
          )}
        </div>
      </div>
    </div>
  );
}

function StoreBadge({ storeType }) {
  const label = STORE_OPTIONS.find((o) => o.value === storeType)?.label;
  if (storeType === "android")
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
        <Smartphone size={12} /> {label}
      </span>
    );
  if (storeType === "ios")
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">
        <Apple size={12} /> {label}
      </span>
    );
  return <span className="shrink-0 text-xs text-slate-300">—</span>;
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
