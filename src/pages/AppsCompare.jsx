import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams, useSearchParams } from "react-router-dom";
import {
  ExternalLink,
  Smartphone,
  Apple,
  Globe,
  Store,
  PenTool,
  Shield,
} from "lucide-react";
import { APP_FIELDS } from "../config/appFields";
import { PORTFOLIO_APP_FIELDS } from "../config/portfolioAppFields";
import { STORE_OPTIONS } from "../config/accountFields";
import { useData } from "../context/DataContext";
import { usePermissions } from "../hooks/usePermissions";
import { StatusBadge } from "../components/Badge";
import { getCompareLink } from "../lib/compareLinks";
import AppIcon from "../components/AppIcon";
import Spinner from "../components/Spinner";

// Only the store listing shows as a chip under the header (Figma / Privacy /
// Website were dropped at the user's request).
const LINK_KEYS = ["appUrl"];

const LINK_META = {
  appUrl: { label: "Store listing", icon: Store },
  figmaUrl: { label: "Figma", icon: PenTool },
  privacyUrl: { label: "Privacy policy", icon: Shield },
  websiteUrl: { label: "Website", icon: Globe },
};

// Shows every app in a compare set, each in its own header box. The set normally
// comes from a saved compare link (/apps/compare/:linkId) created by "Open
// selected", so it's persistent and shareable. A manual ?ids= URL (looked up in
// the apps cache) is kept as a fallback.
export default function AppsCompare() {
  const { linkId } = useParams();
  const location = useLocation();
  const [sp] = useSearchParams();
  const { apps } = useData();
  const { isFieldVisible } = usePermissions();

  // Saved-link mode: load the snapshot from Firestore.
  const [linkState, setLinkState] = useState({ loading: !!linkId, items: null, error: false });
  useEffect(() => {
    if (!linkId) return;
    let alive = true;
    setLinkState({ loading: true, items: null, error: false });
    getCompareLink(linkId)
      .then((d) => {
        if (!alive) return;
        if (d?.items?.length) setLinkState({ loading: false, items: d.items, error: false });
        else setLinkState({ loading: false, items: null, error: true });
      })
      .catch(() => alive && setLinkState({ loading: false, items: null, error: true }));
    return () => {
      alive = false;
    };
  }, [linkId]);

  const items = useMemo(() => {
    if (linkId) return linkState.items ?? [];
    if (location.state?.items?.length) return location.state.items;
    const ids = (sp.get("ids") || "").split(",").filter(Boolean);
    return ids
      .map((id) => apps.find((a) => a.id === id))
      .filter(Boolean)
      .map((a) => ({ kind: "app", data: a }));
  }, [linkId, linkState.items, location.state, sp, apps]);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6">
        {linkState.loading ? (
        <Spinner />
      ) : linkState.error ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-400">
          This compare link no longer exists or was deleted.
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-400">
          No apps selected. Go back, tick the apps you want, then click “Open selected”.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {items.map((it, i) => (
            <DetailBox
              key={`${it.kind}-${it.data?.id ?? i}`}
              item={it}
              isFieldVisible={isFieldVisible}
            />
          ))}
        </div>
        )}
      </div>
    </div>
  );
}

function DetailBox({ item, isFieldVisible }) {
  const { kind, data: app } = item;
  const isPortfolio = kind === "portfolio";
  const fields = isPortfolio ? PORTFOLIO_APP_FIELDS : APP_FIELDS;
  const fieldOf = (key) => fields.find((f) => f.key === key);

  // Account apps respect the viewer's field permissions; client/portfolio apps
  // have no per-field permission, so every non-empty field shows.
  const visible = (key) => (isPortfolio ? true : isFieldVisible("apps", key));
  const hasValue = (key) => {
    const v = app[key];
    if (fieldOf(key)?.type === "boolean") return v === true || v === false;
    return v != null && v !== "";
  };
  const showable = (key) => visible(key) && hasValue(key);

  const links = LINK_KEYS.filter(showable);
  const subtitle = app.accountName || app.clientName || "—";
  const isWebsite = app.type === "website";
  const platformLabel = fieldOf("platform")?.options?.find((o) => o.value === app.platform)?.label;

  // Each box shows only the app's header: icon, name, badges and link chips.
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 gap-3">
          <div className="shrink-0">
            <AppIcon info={{ icon: app.iconUrl }} size={56} />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-xl font-semibold text-slate-900">{app.appName}</h2>
            <p className="truncate text-sm text-slate-500">{subtitle}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {app.appStatus && <StatusBadge value={app.appStatus} />}
              {!isWebsite && app.type && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    app.type === "game" ? "bg-violet-100 text-violet-700" : "bg-sky-100 text-sky-700"
                  }`}
                >
                  {app.type === "game" ? "Game" : "App"}
                </span>
              )}
              <StoreBadge storeType={app.storeType} isWebsite={isWebsite} />
              {platformLabel && <Chip>{platformLabel}</Chip>}
              {app.appVersion && !isWebsite && <Chip>v{app.appVersion}</Chip>}
            </div>
          </div>
        </div>
      </div>

      {links.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          {links.map((key) => {
            let meta = LINK_META[key] ?? { label: fieldOf(key)?.label ?? key, icon: ExternalLink };
            // The store-listing chip reflects the store: App Store (Apple icon)
            // for iOS, Play Store (Play icon) for Android.
            if (key === "appUrl") {
              if (app.storeType === "ios") meta = { label: "App Store", icon: AppStoreIcon };
              else if (app.storeType === "android") meta = { label: "Play Store", icon: PlayStoreIcon };
            }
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

      {/* This app's own notes — one note per line in the data, but laid out as
          wrapping chips so ~4-5 sit on a row and the box stays compact. */}
      {showable("notes") && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Notes</h3>
          {(() => {
            const parts = app.notes
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean);
            return parts.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {parts.map((n, i) => (
                  <span
                    key={i}
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
                  >
                    {n}
                  </span>
                ))}
              </div>
            ) : (
              <p className="whitespace-pre-wrap text-sm text-slate-700">{app.notes}</p>
            );
          })()}
        </div>
      )}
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

function StoreBadge({ storeType, isWebsite }) {
  if (isWebsite)
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
        <Globe size={12} /> Web
      </span>
    );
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

// Brand store logos — lucide has no brand icons, so these are small inline SVGs.
// They take a `size` prop so they drop into the same slot as a lucide icon.
function PlayStoreIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path fill="#00c3ff" d="M48 59.49v393a4.33 4.33 0 0 0 7.37 3.07L260 256 55.37 56.42A4.33 4.33 0 0 0 48 59.49z" />
      <path fill="#00e676" d="M345.8 174 89.22 25.57l-.16-.09c-5.11-2.94-10-2-13.25.6L260 256z" />
      <path fill="#ff3d00" d="M345.8 338 260 256 75.81 485.91c3.26 2.59 8.14 3.54 13.25.6l.16-.09z" />
      <path fill="#ffc400" d="M418 215.49 345.81 174 260 256l85.81 82 72.19-41.49c15.99-9.19 15.99-32.83 0-42.02z" />
    </svg>
  );
}

function AppStoreIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="512" height="512" rx="115" fill="#1E9BF0" />
      <g transform="translate(120 76) scale(0.7)">
        <path
          fill="#fff"
          d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"
        />
      </g>
    </svg>
  );
}
