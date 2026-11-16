import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getCountFromServer, getDocs, query, collection, where } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { usePermissions } from "../hooks/usePermissions";
import StatCard from "../components/StatCard";
import { StatusBadge } from "../components/Badge";
import Spinner from "../components/Spinner";
import { formatDate } from "../lib/dates";

const millis = (v) => (v?.toMillis ? v.toMillis() : 0);

export default function Dashboard() {
  const { accounts, apps, loading } = useData();
  const { profile } = useAuth();
  const { can, isAdmin } = usePermissions();
  const showAccounts = can("accounts", "view");
  const showApps = can("apps", "view");

  // A user with only Portfolio / NGD Apps access can't read the accounts or apps
  // collections wholesale, but they CAN read the apps shared with them. App docs
  // carry a denormalized accountId/accountName, so both totals are derived from
  // those — no accounts read, no rules change, nothing they shouldn't see.
  const showcaseOnly =
    !showAccounts && !showApps && (can("portfolio", "view") || can("ngdApps", "view"));
  const [sharedApps, setSharedApps] = useState(null);

  useEffect(() => {
    if (!showcaseOnly || !profile?.id) return;
    (async () => {
      try {
        const snap = await getDocs(
          query(collection(db, "apps"), where("portfolioUserIds", "array-contains", profile.id))
        );
        setSharedApps(
          snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((a) => a.status === "active")
        );
      } catch {
        setSharedApps([]);
      }
    })();
  }, [showcaseOnly, profile?.id]);

  const sharedAccountCount = useMemo(
    () => new Set((sharedApps ?? []).map((a) => a.accountId).filter(Boolean)).size,
    [sharedApps]
  );

  // Archived totals are the only numbers not already in memory — 1 cheap count
  // each. Archived data is admin-only, so sub-users skip these queries entirely.
  const [archAcc, setArchAcc] = useState(null);
  const [archApp, setArchApp] = useState(null);

  useEffect(() => {
    if (!isAdmin) return;
    (async () => {
      try {
        const [a, p] = await Promise.all([
          getCountFromServer(query(collection(db, "accounts"), where("status", "==", "archived"))),
          getCountFromServer(query(collection(db, "apps"), where("status", "==", "archived"))),
        ]);
        setArchAcc(a.data().count);
        setArchApp(p.data().count);
      } catch {
        /* permission or network issue — leave counts null */
      }
    })();
  }, [isAdmin]);

  if (loading) return <Spinner />;

  // All active-set stats come from the already-loaded caches → zero extra reads.
  const verified = accounts.filter((a) => a.accountVerified).length;
  const payVerified = accounts.filter((a) => a.paymentVerified).length;
  const collab = apps.filter((a) => a.collaboration).length;
  const byStatus = {
    live: apps.filter((a) => a.appStatus === "live").length,
    in_review: apps.filter((a) => a.appStatus === "in_review").length,
    suspended: apps.filter((a) => a.appStatus === "suspended").length,
    removed: apps.filter((a) => a.appStatus === "removed").length,
  };

  const recentApps = [...apps].sort((a, b) => millis(b.createdAt) - millis(a.createdAt)).slice(0, 5);
  const recentAccounts = [...accounts]
    .sort((a, b) => millis(b.updatedAt) - millis(a.updatedAt))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>

      {/* Primary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {showAccounts && (
          <StatCard large label="Total Accounts" value={accounts.length} accent="text-indigo-600" />
        )}
        {showApps && (
          <StatCard large label="Total Apps" value={apps.length} accent="text-indigo-600" />
        )}
        {showcaseOnly && (
          <>
            <StatCard
              large
              label="Total Accounts"
              value={sharedApps == null ? "…" : sharedAccountCount}
              sub="across the apps shared with you"
              accent="text-indigo-600"
            />
            <StatCard
              large
              label="Total Apps"
              value={sharedApps == null ? "…" : sharedApps.length}
              sub="shared with you"
              accent="text-indigo-600"
            />
          </>
        )}
      </div>

      {/* Secondary cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {showAccounts && (
          <>
            <StatCard label="Verified Accounts" value={`${verified} / ${accounts.length}`} />
            <StatCard label="Payment Verified" value={`${payVerified} / ${accounts.length}`} />
            {isAdmin && <StatCard label="Archived Accounts" value={archAcc ?? "…"} />}
          </>
        )}
        {showApps && (
          <>
            <StatCard label="Apps w/ Collaboration" value={collab} />
            <StatCard label="Live" value={byStatus.live} accent="text-green-600" />
            <StatCard label="In Review" value={byStatus.in_review} accent="text-amber-600" />
            <StatCard label="Suspended" value={byStatus.suspended} accent="text-red-600" />
            <StatCard label="Removed" value={byStatus.removed} />
            {isAdmin && <StatCard label="Archived Apps" value={archApp ?? "…"} />}
          </>
        )}
      </div>

      {!showAccounts && !showApps && !showcaseOnly && (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-slate-500">No accounts or apps have been shared with you.</p>
          <p className="mt-1 text-sm text-slate-400">
            Ask an administrator to grant you access
            {can("portfolio", "view") && (
              <>
                , or check your{" "}
                <Link to="/portfolio" className="font-medium text-indigo-600 hover:underline">
                  Portfolio
                </Link>
              </>
            )}
            .
          </p>
        </div>
      )}

      {/* Recent lists */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {showApps && (
          <RecentCard title="Recently Added Apps" to="/apps">
            {recentApps.length === 0 && <Empty>No apps yet.</Empty>}
            {recentApps.map((a) => (
              <Link
                key={a.id}
                to={`/apps/${a.id}`}
                className="flex items-center justify-between rounded-lg px-2 py-2 hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-slate-800">{a.appName}</div>
                  <div className="truncate text-xs text-slate-400">{a.accountName}</div>
                </div>
                <StatusBadge value={a.appStatus} />
              </Link>
            ))}
          </RecentCard>
        )}

        {showAccounts && (
          <RecentCard title="Recently Updated Accounts" to="/accounts">
            {recentAccounts.length === 0 && <Empty>No accounts yet.</Empty>}
            {recentAccounts.map((a) => (
              <Link
                key={a.id}
                to={`/accounts/${a.id}`}
                className="flex items-center justify-between rounded-lg px-2 py-2 hover:bg-slate-50"
              >
                <div className="truncate text-sm font-medium text-slate-800">{a.accountName}</div>
                <div className="text-xs text-slate-400">{formatDate(a.updatedAt)}</div>
              </Link>
            ))}
          </RecentCard>
        )}
      </div>
    </div>
  );
}

function RecentCard({ title, to, children }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">{title}</h2>
        <Link to={to} className="text-xs font-medium text-indigo-600 hover:underline">
          View all
        </Link>
      </div>
      <div className="divide-y divide-slate-50">{children}</div>
    </div>
  );
}

const Empty = ({ children }) => <div className="py-6 text-center text-sm text-slate-400">{children}</div>;
