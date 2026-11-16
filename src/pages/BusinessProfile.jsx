import { useEffect, useState } from "react";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { Building2, Save, Eye } from "lucide-react";
import { Link } from "react-router-dom";
import { db } from "../firebase";
import { COMPANY_FIELDS, COMPANY_SECTIONS } from "../config/companyFields";
import { seedFromConfig } from "../lib/companyProfile";
import { useData } from "../context/DataContext";
import { useToast } from "../context/ToastContext";
import { logAction } from "../lib/audit";
import Spinner from "../components/Spinner";

const inp =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500";

const fieldOf = (key) => COMPANY_FIELDS.find((f) => f.key === key);

export default function BusinessProfile() {
  const { refresh } = useData();
  const toast = useToast();

  const [values, setValues] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [isNew, setIsNew] = useState(false);

  // Load the saved profile; if there isn't one yet, pre-fill from the old
  // config file so the first save starts from what was already configured.
  useEffect(() => {
    (async () => {
      try {
        const snap = await getDoc(doc(db, "settings", "company"));
        if (snap.exists()) {
          setValues({ ...seedFromConfig(), ...snap.data() });
        } else {
          setIsNew(true);
          setValues(seedFromConfig());
        }
      } catch {
        setIsNew(true);
        setValues(seedFromConfig());
      }
    })();
  }, []);

  if (!values) return <Spinner />;

  const set = (key, val) => setValues((v) => ({ ...v, [key]: val }));

  const save = async (e) => {
    e.preventDefault();
    if (!String(values.businessName ?? "").trim()) {
      setError("Business name is required");
      return;
    }
    setError("");
    setBusy(true);

    // Persist only the configured fields, trimmed.
    const payload = {};
    for (const f of COMPANY_FIELDS) {
      const v = values[f.key];
      payload[f.key] = typeof v === "string" ? v.trim() : v ?? "";
    }

    try {
      await setDoc(
        doc(db, "settings", "company"),
        {
          ...payload,
          updatedAt: serverTimestamp(),
          updatedByName:
            getAuth().currentUser?.displayName || getAuth().currentUser?.email || null,
        },
        { merge: true }
      );
      await logAction({
        action: isNew ? "create" : "update",
        entity: "settings",
        entityId: "company",
        entityName: payload.businessName,
      });
      setIsNew(false);
      await refresh();
      toast.success("Business profile saved");
    } catch {
      toast.error("Failed to save business profile");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-slate-900">
            <Building2 size={22} className="text-indigo-600" />
            Business Profile
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            These details print on every invoice. Changes apply immediately — no redeploy needed.
          </p>
        </div>
        <Link
          to="/invoices"
          className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          <Eye size={15} /> Go to Invoices
        </Link>
      </div>

      {isNew && (
        <div className="rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
          No business profile saved yet — the form below is pre-filled from the values in{" "}
          <code className="rounded bg-amber-100 px-1">src/config/companyInfo.js</code>. Review them
          and save.
        </div>
      )}

      {error && (
        <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      )}

      <form onSubmit={save} className="space-y-5">
        {COMPANY_SECTIONS.map((section) => (
          <section key={section.title} className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-700">{section.title}</h2>
            {section.hint && <p className="mt-0.5 text-xs text-slate-400">{section.hint}</p>}

            <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
              {section.keys.map((key) => {
                const f = fieldOf(key);
                if (!f) return null;
                const full = f.type === "textarea";
                return (
                  <div key={key} className={full ? "sm:col-span-2" : ""}>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      {f.label}
                      {f.required && <span className="text-red-500"> *</span>}
                    </label>
                    {full ? (
                      <textarea
                        rows={key === "addressText" ? 4 : 3}
                        className={inp}
                        placeholder={
                          key === "addressText" ? "One line per row — printed as-is" : undefined
                        }
                        value={values[key] ?? ""}
                        onChange={(e) => set(key, e.target.value)}
                      />
                    ) : (
                      <input
                        type={f.type === "email" ? "email" : f.type === "url" ? "url" : "text"}
                        className={inp}
                        value={values[key] ?? ""}
                        onChange={(e) => set(key, e.target.value)}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <Save size={16} />
            {busy ? "Saving…" : "Save business profile"}
          </button>
        </div>
      </form>
    </div>
  );
}
