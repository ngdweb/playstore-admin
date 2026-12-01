import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, getDocs, query, where } from "firebase/firestore";
import { ExternalLink, Search, Smartphone, Apple, Handshake, Tag } from "lucide-react";
import { db } from "../firebase";
import { STORE_OPTIONS } from "../config/accountFields";
import { APP_PLATFORM_OPTIONS, APP_TYPE_OPTIONS } from "../config/appFields";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useToast } from "../context/ToastContext";
import { usePermissions } from "../hooks/usePermissions";
import { openCompare } from "../lib/compareLinks";
import { StatusBadge } from "../components/Badge";
import AppIcon from "../components/AppIcon";
import SelectCircle from "../components/SelectCircle";
import Spinner from "../components/Spinner";

const PLATFORMS = [
  { value: "all", label: "All" },
  { value: "android", label: "Android" },
  { value: "ios", label: "Apple" },
];

// App / Game pill filter (the `type` field). Account apps have no websites.
const CATEGORIES = [{ value: "all", label: "All" }, ...APP_TYPE_OPTIONS];

// Our own apps (the ones published under our accounts). Client/portfolio-only
// entries are deliberately excluded — those live on the Portfolio screen.
export default function NgdApps() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { can } = usePermissions();
  const { apps: cachedApps, loading: cacheLoading } = useData();
  const toast = useToast();
  const uid = profile?.id;

  // If the user can read the apps collection, the cache already has everything.
  // Otherwise fall back to just the apps shared with them (portfolioUserIds),
  // which is what the security rules allow them to read.
  const canReadAllApps = can("apps", "view");
  const [ownApps, setOwnApps] = useState(null);

  useEffect(() => {
    if (canReadAllApps || !uid) return;
    (async () => {
      try {
        const snap = await getDocs(
          query(collection(db, "apps"), where("portfolioUserIds", "array-contains", uid))
        );
        setOwnApps(
          snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((a) => a.status === "active")
        );
      } catch {
        setOwnApps([]);
      }
    })();
  }, [canReadAllApps, uid]);

  const source = canReadAllApps ? cachedApps : ownApps ?? [];
  const loading = canReadAllApps ? cacheLoading : ownApps == null;

  const [search, setSearch] = useState("");
  const [platform, setPlatform] = useState("all");
  const [cat, setCat] = useState("all"); // App / Game (the `type` field)
  const [accountId, setAccountId] = useState("all");
  const [selected, setSelected] = useState(() => new Set()); // ids ticked for "Open selected"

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

  const accountOptions = useMemo(() => {
    const m = new Map();
    for (const a of source) {
      if (a.accountId && !m.has(a.accountId)) m.set(a.accountId, a.accountName || "Unnamed account");
    }
    return [...m.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((x, y) => x.label.localeCompare(y.label));
  }, [source]);

  const rows = useMemo(() => {
    let out = source;
    if (accountId !== "all") out = out.filter((a) => a.accountId === accountId);
    if (platform !== "all") out = out.filter((a) => a.storeType === platform);
    // Missing `type` counts as "app" so every app is included.
    if (cat !== "all") out = out.filter((a) => (a.type || "app") === cat);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      out = out.filter(
        (a) =>
          String(a.appName ?? "").toLowerCase().includes(q) ||
          String(a.accountName ?? "").toLowerCase().includes(q)
      );
    }
    return [...out].sort((a, b) => String(a.appName ?? "").localeCompare(String(b.appName ?? "")));
  }, [source, accountId, platform, cat, search]);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">NGD Apps</h1>
          <p className="text-sm text-slate-500">Apps published under our own accounts.</p>
        </div>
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
                platform === p.value
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {p.label}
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
          No apps to show.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((a) => (
            // The whole card is the store link. Apps without a URL fall back to
            // the app detail screen so the card is never a dead end.
            <CardShell
              key={a.id}
              app={a}
              selected={selected.has(a.id)}
              onOpenDetail={() => navigate(`/apps/${a.id}`)}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <AppIcon info={{ icon: a.iconUrl }} size={40} />
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900">{a.appName}</div>
                    <div className="truncate text-xs text-slate-400">{a.accountName || "—"}</div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <StoreBadge storeType={a.storeType} />
                  <SelectCircle
                    selected={selected.has(a.id)}
                    onToggle={() => toggleSelect(a.id)}
                    disabled={!!a.collaboration}
                    title={a.collaboration ? "Collaboration apps can’t be selected" : undefined}
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <StatusBadge value={a.appStatus} />
                {a.platform && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                    {APP_PLATFORM_OPTIONS.find((o) => o.value === a.platform)?.label ?? a.platform}
                  </span>
                )}
                {a.appVersion && <span className="text-xs text-slate-400">v{a.appVersion}</span>}
              </div>

              {/* Availability flags — only shown when true, so the card stays clean. */}
              {(a.openToCollab || a.openToSell) && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {a.openToCollab && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-700">
                      <Handshake size={12} /> Open to collaboration
                    </span>
                  )}
                  {a.openToSell && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
                      <Tag size={12} /> For sale
                    </span>
                  )}
                </div>
              )}

              {/* Not a nested <a> — the card itself is the link. */}
              <span
                className={`mt-3 inline-flex items-center gap-1 text-sm font-medium ${
                  a.appUrl ? "text-indigo-600" : "text-slate-300"
                }`}
              >
                {a.appUrl ? (
                  <>
                    Open store listing <ExternalLink size={13} />
                  </>
                ) : (
                  "No store URL"
                )}
              </span>
            </CardShell>
          ))}
        </div>
      )}
    </div>
  );
}

// Clicking a card opens the app's store listing in a new tab. Apps that have no
// store URL yet fall back to opening the app detail screen instead.
function CardShell({ app, selected, onOpenDetail, children }) {
  const cls = `flex cursor-pointer flex-col rounded-xl border bg-white p-4 no-underline hover:border-indigo-300 ${
    selected ? "border-indigo-400 ring-1 ring-indigo-200" : "border-slate-200"
  }`;

  if (app.appUrl) {
    return (
      <a href={app.appUrl} target="_blank" rel="noreferrer" className={cls}>
        {children}
      </a>
    );
  }
  return (
    <div onClick={onOpenDetail} className={cls}>
      {children}
    </div>
  );
}

function StoreBadge({ storeType }) {
  const label = STORE_OPTIONS.find((o) => o.value === storeType)?.label;
  if (!label) return <span className="shrink-0 text-xs text-slate-300">—</span>;
  const isAndroid = storeType === "android";
  const Icon = isAndroid ? Smartphone : Apple;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
        isAndroid ? "bg-green-100 text-green-700" : "bg-slate-200 text-slate-700"
      }`}
    >
      <Icon size={12} /> {label}
    </span>
  );
}
