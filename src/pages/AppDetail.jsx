import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Timestamp } from "firebase/firestore";
import {
  ArrowLeft,
  Pencil,
  Archive,
  Plus,
  Trash2,
  CheckSquare,
  Square,
  ExternalLink,
  Smartphone,
  Apple,
  Store,
  PenTool,
  Shield,
  Globe,
} from "lucide-react";
import { APP_FIELDS } from "../config/appFields";
import { STORE_OPTIONS } from "../config/accountFields";
import { useData } from "../context/DataContext";
import { usePermissions } from "../hooks/usePermissions";
import { useToast } from "../context/ToastContext";
import { setStatus, saveAppVersionTasks } from "../lib/firestoreHelpers";
import { BoolBadge, StatusBadge } from "../components/Badge";
import { formatDate } from "../lib/dates";
import AppIcon from "../components/AppIcon";
import ConfirmDialog from "../components/ConfirmDialog";

const newId = () =>
  (crypto.randomUUID && crypto.randomUUID()) || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

// Fields rendered by the header / link chips / notes — kept out of the detail grid.
const HEADER_KEYS = ["accountId", "appName", "appStatus", "platform", "iconUrl", "type"];
const LINK_KEYS = ["appUrl", "figmaUrl", "privacyUrl", "websiteUrl"];

// Grouped sections for the detail grid. Anything in the config that isn't listed
// here still shows up under "Other", so new fields are never silently dropped.
const GROUPS = [
  { title: "Release", keys: ["appVersion", "sdkVersion", "appCreation", "appUpdate"] },
  { title: "Availability", keys: ["openToCollab", "openToSell"] },
  { title: "Collaboration", keys: ["collaboration", "collaborationCompany", "collaborationCountry"] },
  { title: "Monetization", keys: ["admobAccount"] },
];

const LINK_META = {
  appUrl: { label: "Store listing", icon: Store },
  figmaUrl: { label: "Figma", icon: PenTool },
  privacyUrl: { label: "Privacy policy", icon: Shield },
  websiteUrl: { label: "Website", icon: Globe },
};

export default function AppDetail({ compact = false }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { apps, refresh } = useData();
  const { can, isFieldVisible } = usePermissions();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);

  const app = apps.find((a) => a.id === id);

  // Next-version task list. Kept in local state for instant feedback; synced from
  // the app doc whenever the cached copy changes.
  const [tasks, setTasks] = useState([]);
  const [newTask, setNewTask] = useState("");
  useEffect(() => {
    setTasks(app?.versionTasks ?? []);
  }, [app?.id, app?.versionTasks]);

  if (!app) {
    return (
      <div className="space-y-4">
        <Back />
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
          App not found (it may be archived).
        </div>
      </div>
    );
  }

  const visible = (key) => isFieldVisible("apps", key);
  const fieldOf = (key) => APP_FIELDS.find((f) => f.key === key);
  const canEdit = can("apps", "edit");
  const doneCount = tasks.filter((t) => t.done).length;
  const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

  // Only render a field if it's permitted AND has a value.
  const hasValue = (key) => {
    const v = app[key];
    if (fieldOf(key)?.type === "boolean") return v === true || v === false;
    return v != null && v !== "";
  };
  const showable = (key) => visible(key) && hasValue(key);

  // Compact (full-screen compare) mode drops the Figma chip.
  const links = LINK_KEYS.filter(showable).filter((k) => !(compact && k === "figmaUrl"));

  // Build the grid sections, then sweep up any ungrouped config fields. Compact
  // mode hides the Availability and Collaboration sections.
  const activeGroups = compact
    ? GROUPS.filter((g) => g.title !== "Availability" && g.title !== "Collaboration")
    : GROUPS;
  const grouped = activeGroups.map((g) => ({ ...g, keys: g.keys.filter(showable) })).filter(
    (g) => g.keys.length
  );
  const accounted = new Set([...HEADER_KEYS, ...LINK_KEYS, "notes", ...GROUPS.flatMap((g) => g.keys)]);
  const otherKeys = APP_FIELDS.map((f) => f.key).filter((k) => !accounted.has(k) && showable(k));
  if (otherKeys.length) grouped.push({ title: "Other", keys: otherKeys });

  const platformLabel = fieldOf("platform")?.options?.find((o) => o.value === app.platform)?.label;

  const archive = async () => {
    setConfirming(false);
    try {
      await setStatus("apps", app.id, app.appName, "archived");
      await refresh();
      toast.success("App archived");
      navigate("/apps");
    } catch {
      toast.error("Failed to archive");
    }
  };

  // Persist a new task array optimistically, then sync the cache.
  const persist = async (next) => {
    const prev = tasks;
    setTasks(next);
    try {
      await saveAppVersionTasks(app.id, next);
      refresh();
    } catch {
      setTasks(prev);
      toast.error("Failed to save tasks");
    }
  };

  const addTask = () => {
    const title = newTask.trim();
    if (!title) return;
    setNewTask("");
    persist([...tasks, { id: newId(), title, done: false, doneAt: null, createdAt: Timestamp.now() }]);
  };

  const toggleTask = (taskId) =>
    persist(
      tasks.map((t) =>
        t.id === taskId ? { ...t, done: !t.done, doneAt: !t.done ? Timestamp.now() : null } : t
      )
    );

  const deleteTask = (taskId) => persist(tasks.filter((t) => t.id !== taskId));

  return (
    <div className="space-y-5">
      <Back />

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 gap-4">
            {visible("iconUrl") && (
              <div className="shrink-0">
                <AppIcon info={{ icon: app.iconUrl }} size={64} />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-semibold text-slate-900">{app.appName}</h1>
              {visible("accountId") &&
                (can("accounts", "view") ? (
                  <Link
                    to={`/accounts/${app.accountId}`}
                    className="text-sm text-indigo-600 hover:underline"
                  >
                    {app.accountName}
                  </Link>
                ) : (
                  <span className="text-sm text-slate-500">{app.accountName}</span>
                ))}

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {visible("appStatus") && <StatusBadge value={app.appStatus} />}
                {visible("type") && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      app.type === "game" ? "bg-violet-100 text-violet-700" : "bg-sky-100 text-sky-700"
                    }`}
                  >
                    {app.type === "game" ? "Game" : "App"}
                  </span>
                )}
                <StoreBadge storeType={app.storeType} />
                {visible("platform") && platformLabel && (
                  <Chip>{platformLabel}</Chip>
                )}
                {visible("appVersion") && app.appVersion && <Chip>v{app.appVersion}</Chip>}
                {visible("collaboration") && app.collaboration && (
                  <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-700">
                    Collaboration
                  </span>
                )}
              </div>
            </div>
          </div>

          {!compact && (
            <div className="flex shrink-0 gap-2">
              {canEdit && (
                <button
                  onClick={() => navigate(`/apps/${id}/edit`)}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  <Pencil size={15} /> Edit
                </button>
              )}
              {can("apps", "archive") && (
                <button
                  onClick={() => setConfirming(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                >
                  <Archive size={15} /> Archive
                </button>
              )}
            </div>
          )}
        </div>

        {/* Link chips — keeps long URLs out of the layout */}
        {links.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            {links.map((key) => {
              const meta = LINK_META[key] ?? { label: fieldOf(key)?.label ?? key, icon: ExternalLink };
              const Icon = meta.icon;
              return (
                <a
                  key={key}
                  href={app[key]}
                  target="_blank"
                  rel="noreferrer"
                  title={app[key]}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  <Icon size={14} />
                  {meta.label}
                  <ExternalLink size={12} className="text-slate-400" />
                </a>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Details ────────────────────────────────────────────────────── */}
      {grouped.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {grouped.map((g) => (
            <section key={g.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
                {g.title}
              </h2>
              <dl className="space-y-0.5">
                {g.keys.map((key) => {
                  const f = fieldOf(key);
                  return (
                    <div
                      key={key}
                      className="flex items-start justify-between gap-4 rounded-lg px-2 py-2 hover:bg-slate-50"
                    >
                      <dt className="text-sm text-slate-500">{f.label}</dt>
                      <dd className="min-w-0 text-right text-sm font-medium text-slate-800">
                        <Value field={f} app={app} />
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          ))}
        </div>
      )}

      {/* Notes */}
      {showable("notes") && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Notes</h2>
          <p className="whitespace-pre-wrap text-sm text-slate-700">{app.notes}</p>
        </section>
      )}

      {/* ── Next version tasks (hidden in compact/full-screen mode) ─────── */}
      {!compact && (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-slate-900">Next Version Tasks</h2>
          {tasks.length > 0 && (
            <div className="flex items-center gap-2.5">
              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-green-500 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="shrink-0 text-sm text-slate-400">
                {doneCount}/{tasks.length}
              </span>
            </div>
          )}
        </div>

        {canEdit && (
          <div className="mb-3 flex gap-2">
            <input
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addTask()}
              placeholder="Add a task for the next version…"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <button
              onClick={addTask}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Plus size={16} /> Add
            </button>
          </div>
        )}

        {tasks.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            No tasks yet.{canEdit ? " Add the first task for the next version above." : ""}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {tasks.map((t) => (
              <li key={t.id} className="group flex items-center gap-3 py-2.5">
                <button
                  onClick={() => canEdit && toggleTask(t.id)}
                  disabled={!canEdit}
                  className={`shrink-0 ${t.done ? "text-green-600" : "text-slate-400"} ${
                    canEdit ? "hover:text-green-600" : "cursor-default"
                  }`}
                  title={t.done ? "Mark as not done" : "Mark as done"}
                >
                  {t.done ? <CheckSquare size={18} /> : <Square size={18} />}
                </button>
                <span
                  className={`flex-1 text-sm ${
                    t.done ? "text-slate-400 line-through" : "text-slate-800"
                  }`}
                >
                  {t.title}
                </span>
                {t.done && t.doneAt && (
                  <span className="shrink-0 text-xs text-slate-400">{formatDate(t.doneAt)}</span>
                )}
                {canEdit && (
                  <button
                    onClick={() => deleteTask(t.id)}
                    title="Delete task"
                    className="shrink-0 rounded-lg p-1 text-slate-300 opacity-0 transition-opacity hover:bg-red-50 hover:text-red-500 group-hover:opacity-100"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      )}

      {/* Footer meta */}
      <p className="px-1 text-xs text-slate-400">
        Last updated by {app.updatedByName || app.createdByName || "—"}
        {app.updatedAt && ` · ${formatDate(app.updatedAt)}`}
      </p>

      <ConfirmDialog
        open={confirming}
        title="Archive app?"
        message={`"${app.appName}" will be moved to Archived.`}
        confirmLabel="Archive"
        danger
        onConfirm={archive}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}

function Chip({ children }) {
  return (
    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
      {children}
    </span>
  );
}

function StoreBadge({ storeType }) {
  const label = STORE_OPTIONS.find((o) => o.value === storeType)?.label;
  if (!label) return null;
  const isAndroid = storeType === "android";
  const Icon = isAndroid ? Smartphone : Apple;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
        isAndroid ? "bg-green-100 text-green-700" : "bg-slate-200 text-slate-700"
      }`}
    >
      <Icon size={12} /> {label}
    </span>
  );
}

function Value({ field, app }) {
  const value = app[field.key];
  if (field.type === "boolean") return <BoolBadge value={!!value} />;
  if (field.type === "accountRef") return app.accountName || <span className="text-slate-300">—</span>;
  if (field.key === "appStatus") return <StatusBadge value={value} />;
  if (field.type === "select")
    return field.options?.find((o) => o.value === value)?.label ?? value ?? "—";
  if (field.type === "date") return value ? formatDate(value) : <span className="text-slate-300">—</span>;
  if (!value) return <span className="text-slate-300">—</span>;
  if (field.type === "url")
    return (
      <a
        href={value}
        target="_blank"
        rel="noreferrer"
        title={value}
        className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
      >
        Open <ExternalLink size={12} />
      </a>
    );
  return <span className="break-words">{String(value)}</span>;
}

const Back = () => (
  <Link to="/apps" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
    <ArrowLeft size={15} /> Back to Apps
  </Link>
);
