import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { doc, getDoc, updateDoc, serverTimestamp, collection, getDocs, query, where } from "firebase/firestore";
import { ArrowLeft, Search } from "lucide-react";
import { db } from "../firebase";
import { ACCOUNT_FIELDS } from "../config/accountFields";
import { APP_FIELDS } from "../config/appFields";
import { CLIENT_FIELDS } from "../config/clientFields";
import { EMPLOYEE_FIELDS } from "../config/employeeFields";
import { useToast } from "../context/ToastContext";
import { useData } from "../context/DataContext";
import { createSubUser } from "../lib/createSubUser";
import { setUserPortfolio } from "../lib/firestoreHelpers";
import { logAction } from "../lib/audit";
import Spinner from "../components/Spinner";

const ACTIONS = ["view", "create", "edit", "archive"];
// `actions` limits which columns are offered; omit it for the full set. The
// showcase screens reuse the app fields, so they get no hidden-fields section.
const ENTITIES = [
  { key: "accounts", label: "Accounts", fields: ACCOUNT_FIELDS },
  { key: "apps", label: "Apps", fields: APP_FIELDS },
  { key: "clients", label: "Clients", fields: CLIENT_FIELDS },
  { key: "employees", label: "Employees", fields: EMPLOYEE_FIELDS },
  // Portfolio: `create` lets a sub-user add their own client apps/websites,
  // `edit` lets them change the ones shared with them. Deleting stays with
  // admins — portfolio entries are hard-deleted, with no archive to undo it.
  { key: "portfolio", label: "Portfolio", fields: [], actions: ["view", "create", "edit"] },
  { key: "ngdApps", label: "NGD Apps", fields: [], actions: ["view"] },
];

// Sensitive fields are hidden by default on create.
function defaultHidden(fields) {
  return fields.filter((f) => f.sensitive).map((f) => f.key);
}
function emptyPerms() {
  return {
    accounts: { view: true, create: false, edit: false, archive: false, hiddenFields: defaultHidden(ACCOUNT_FIELDS) },
    apps: { view: true, create: false, edit: false, archive: false, hiddenFields: defaultHidden(APP_FIELDS) },
    clients: { view: false, create: false, edit: false, archive: false, hiddenFields: defaultHidden(CLIENT_FIELDS) },
    employees: { view: false, create: false, edit: false, archive: false, hiddenFields: defaultHidden(EMPLOYEE_FIELDS) },
    // Portfolio was previously visible to everyone, so it stays on by default.
    portfolio: { view: true, create: false, edit: false, archive: false, hiddenFields: [] },
    ngdApps: { view: false, create: false, edit: false, archive: false, hiddenFields: [] },
  };
}

export default function UserForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const toast = useToast();

  const { apps, loading: dataLoading, refresh } = useData();

  const [loading, setLoading] = useState(isEdit);
  const [busy, setBusy] = useState(false);
  const [existing, setExisting] = useState(null);

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [perms, setPerms] = useState(emptyPerms);

  // Portfolio app assignment. Source of truth is each app's portfolioUserIds;
  // we derive this user's current selection from the loaded apps once available.
  const [portfolioSel, setPortfolioSel] = useState([]);
  const [appSearch, setAppSearch] = useState("");
  const portfolioInited = useRef(false);

  // Standalone client/portfolio apps (separate collection).
  const [clientApps, setClientApps] = useState([]);
  const [clientSel, setClientSel] = useState([]);
  const [clientSearch, setClientSearch] = useState("");
  const clientInited = useRef(false);

  useEffect(() => {
    if (portfolioInited.current || !isEdit || dataLoading) return;
    setPortfolioSel(apps.filter((a) => (a.portfolioUserIds || []).includes(id)).map((a) => a.id));
    portfolioInited.current = true;
  }, [apps, dataLoading, id, isEdit]);

  // Load client apps (admin only screen), then init this user's current selection.
  useEffect(() => {
    (async () => {
      const snap = await getDocs(
        query(collection(db, "portfolioApps"), where("status", "==", "active"))
      );
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setClientApps(list);
      if (isEdit && !clientInited.current) {
        setClientSel(list.filter((a) => (a.portfolioUserIds || []).includes(id)).map((a) => a.id));
        clientInited.current = true;
      }
    })();
  }, [id, isEdit]);

  const toggleApp = (appId) =>
    setPortfolioSel((sel) =>
      sel.includes(appId) ? sel.filter((x) => x !== appId) : [...sel, appId]
    );
  const toggleClient = (appId) =>
    setClientSel((sel) =>
      sel.includes(appId) ? sel.filter((x) => x !== appId) : [...sel, appId]
    );

  useEffect(() => {
    if (!isEdit) return;
    (async () => {
      const snap = await getDoc(doc(db, "users", id));
      if (snap.exists()) {
        const u = snap.data();
        setExisting(u);
        setDisplayName(u.displayName || "");
        setEmail(u.email || "");
        // Merge to guarantee both entities + all keys exist.
        setPerms({
          accounts: { ...emptyPerms().accounts, ...u.permissions?.accounts },
          apps: { ...emptyPerms().apps, ...u.permissions?.apps },
          clients: { ...emptyPerms().clients, ...u.permissions?.clients },
          employees: { ...emptyPerms().employees, ...u.permissions?.employees },
          portfolio: { ...emptyPerms().portfolio, ...u.permissions?.portfolio },
          ngdApps: { ...emptyPerms().ngdApps, ...u.permissions?.ngdApps },
        });
      }
      setLoading(false);
    })();
  }, [id, isEdit]);

  // Every create/edit/archive flow lives inside a screen gated by `view`, so
  // granting one of those without view would be a permission that does nothing.
  const toggleAction = (entity, action) =>
    setPerms((p) => {
      const next = { ...p[entity], [action]: !p[entity][action] };
      if (action !== "view" && next[action]) next.view = true;
      return { ...p, [entity]: next };
    });

  const toggleHidden = (entity, key) =>
    setPerms((p) => {
      const set = new Set(p[entity].hiddenFields);
      set.has(key) ? set.delete(key) : set.add(key);
      return { ...p, [entity]: { ...p[entity], hiddenFields: [...set] } };
    });

  const submit = async (e) => {
    e.preventDefault();
    // Normalize: hiddenFields always arrays, all action keys present.
    const permissions = {
      accounts: { ...perms.accounts, hiddenFields: [...perms.accounts.hiddenFields] },
      apps: { ...perms.apps, hiddenFields: [...perms.apps.hiddenFields] },
      clients: { ...perms.clients, hiddenFields: [...perms.clients.hiddenFields] },
      employees: { ...perms.employees, hiddenFields: [...perms.employees.hiddenFields] },
      portfolio: { ...perms.portfolio, hiddenFields: [] },
      ngdApps: { ...perms.ngdApps, hiddenFields: [] },
    };

    setBusy(true);
    try {
      let uid = id;
      if (isEdit) {
        await updateDoc(doc(db, "users", id), { displayName, permissions, updatedAt: serverTimestamp() });
        await logAction({
          action: "update",
          entity: "user",
          entityId: id,
          entityName: displayName || email,
        });
        toast.success("User updated");
      } else {
        if (password.length < 6) {
          toast.error("Password must be at least 6 characters");
          setBusy(false);
          return;
        }
        uid = await createSubUser({ email, password, displayName, permissions });
        toast.success("Sub-user created");
      }
      // Apply portfolio app assignment (writes portfolioUserIds on the apps).
      await setUserPortfolio(uid, portfolioSel, apps, "apps");
      await setUserPortfolio(uid, clientSel, clientApps, "portfolioApps");
      await refresh();
      navigate("/users");
    } catch (err) {
      toast.error(
        err?.code === "auth/email-already-in-use"
          ? "That email is already registered."
          : "Failed to save user"
      );
      setBusy(false);
    }
  };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-5">
      <Link to="/users" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft size={15} /> Back to Users
      </Link>
      <h1 className="text-2xl font-semibold text-slate-900">
        {isEdit ? "Edit Sub-User" : "Create Sub-User"}
      </h1>

      <form onSubmit={submit} className="space-y-6">
        {/* Identity */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Labeled label="Display Name">
              <input className={inp} value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
            </Labeled>
            <Labeled label="Email">
              <input
                type="email"
                className={inp}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isEdit}
              />
            </Labeled>
            {!isEdit && (
              <Labeled label="Password">
                <input
                  type="password"
                  className={inp}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </Labeled>
            )}
          </div>
          {isEdit && (
            <p className="mt-3 text-xs text-slate-400">
              Email and password can't be changed here. Use “Send password reset” on the users list.
            </p>
          )}
        </div>

        {/* Permission matrix */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">Permissions</h2>
          <table className="text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wide text-slate-400">
                <th className="py-1 pr-6 text-left font-medium">Entity</th>
                {ACTIONS.map((a) => (
                  <th key={a} className="px-3 py-1 text-center font-medium capitalize">
                    {a}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ENTITIES.map((ent) => (
                <tr key={ent.key}>
                  <td className="py-1.5 pr-6 font-medium text-slate-700">{ent.label}</td>
                  {ACTIONS.map((a) => (
                    <td key={a} className="px-3 py-1.5 text-center">
                      {ent.actions && !ent.actions.includes(a) ? (
                        <span className="text-slate-300">—</span>
                      ) : (
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-slate-300"
                          checked={perms[ent.key][a]}
                          onChange={() => toggleAction(ent.key, a)}
                        />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Hidden fields */}
        {ENTITIES.filter((ent) => ent.fields.length > 0).map((ent) => (
          <div key={ent.key} className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-1 text-sm font-semibold text-slate-700">Hidden fields — {ent.label}</h2>
            <p className="mb-3 text-xs text-slate-400">Checked fields are hidden from this user.</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {ent.fields.map((f) => (
                <label key={f.key} className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-slate-300"
                    checked={perms[ent.key].hiddenFields.includes(f.key)}
                    onChange={() => toggleHidden(ent.key, f.key)}
                  />
                  {f.label}
                  {f.sensitive && <span className="text-xs text-amber-600">•</span>}
                </label>
              ))}
            </div>
          </div>
        ))}

        {/* Portfolio apps */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700">Portfolio — account apps</h2>
            <div className="flex gap-3 text-xs">
              <button
                type="button"
                onClick={() => setPortfolioSel(apps.map((a) => a.id))}
                className="font-medium text-indigo-600 hover:underline"
              >
                Select all
              </button>
              <button
                type="button"
                onClick={() => setPortfolioSel([])}
                className="font-medium text-slate-500 hover:underline"
              >
                Clear
              </button>
            </div>
          </div>
          <p className="mb-3 text-xs text-slate-400">
            Which account apps this user can see in their Portfolio. {portfolioSel.length} selected.
          </p>

          <div className="relative mb-3">
            <Search size={15} className="absolute left-2.5 top-2.5 text-slate-400" />
            <input
              value={appSearch}
              onChange={(e) => setAppSearch(e.target.value)}
              placeholder="Search apps…"
              className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-slate-100 p-2">
            {apps.length === 0 && <p className="p-2 text-sm text-slate-400">No apps yet.</p>}
            {apps
              .filter((a) => {
                const q = appSearch.trim().toLowerCase();
                if (!q) return true;
                return (
                  String(a.appName ?? "").toLowerCase().includes(q) ||
                  String(a.accountName ?? "").toLowerCase().includes(q)
                );
              })
              .map((a) => (
                <label
                  key={a.id}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-slate-300"
                    checked={portfolioSel.includes(a.id)}
                    onChange={() => toggleApp(a.id)}
                  />
                  <span className="font-medium">{a.appName}</span>
                  <span className="text-xs text-slate-400">
                    — {a.accountName}
                    {a.storeType ? ` · ${a.storeType === "ios" ? "iOS" : "Android"}` : ""}
                  </span>
                </label>
              ))}
          </div>
        </div>

        {/* Client / portfolio apps assignment */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700">Portfolio — client apps</h2>
            <div className="flex gap-3 text-xs">
              <button
                type="button"
                onClick={() => setClientSel(clientApps.map((a) => a.id))}
                className="font-medium text-indigo-600 hover:underline"
              >
                Select all
              </button>
              <button
                type="button"
                onClick={() => setClientSel([])}
                className="font-medium text-slate-500 hover:underline"
              >
                Clear
              </button>
            </div>
          </div>
          <p className="mb-3 text-xs text-slate-400">
            Which standalone client apps this user can see. {clientSel.length} selected.
          </p>

          <div className="relative mb-3">
            <Search size={15} className="absolute left-2.5 top-2.5 text-slate-400" />
            <input
              value={clientSearch}
              onChange={(e) => setClientSearch(e.target.value)}
              placeholder="Search client apps…"
              className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-slate-100 p-2">
            {clientApps.length === 0 && (
              <p className="p-2 text-sm text-slate-400">
                No client apps yet. Add them from the Portfolio screen.
              </p>
            )}
            {clientApps
              .filter((a) => {
                const q = clientSearch.trim().toLowerCase();
                if (!q) return true;
                return (
                  String(a.appName ?? "").toLowerCase().includes(q) ||
                  String(a.clientName ?? "").toLowerCase().includes(q)
                );
              })
              .map((a) => (
                <label
                  key={a.id}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-slate-300"
                    checked={clientSel.includes(a.id)}
                    onChange={() => toggleClient(a.id)}
                  />
                  <span className="font-medium">{a.appName}</span>
                  <span className="text-xs text-slate-400">
                    {a.clientName ? `— ${a.clientName}` : ""}
                    {a.storeType ? ` · ${a.storeType === "ios" ? "iOS" : "Android"}` : ""}
                  </span>
                </label>
              ))}
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => navigate("/users")}
            className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {busy ? "Saving…" : isEdit ? "Save changes" : "Create sub-user"}
          </button>
        </div>
      </form>
    </div>
  );
}

const inp =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-400";

const Labeled = ({ label, children }) => (
  <div>
    <label className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
    {children}
  </div>
);
