import { useState } from "react";
import { Link } from "react-router-dom";
import { addDoc, collection, getCountFromServer, serverTimestamp, Timestamp } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { ArrowLeft, Upload, AlertTriangle, CheckCircle2 } from "lucide-react";
import { db } from "../firebase";
import { useToast } from "../context/ToastContext";
import { useData } from "../context/DataContext";
import { logAction } from "../lib/audit";
import DATA from "../data/employeeImport.json";

// ONE-TIME importer for the NGD salary spreadsheet. Admin-only.
// Safe to delete this page (and src/data/employeeImport.json) once the import is done.
function isoToTs(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return null;
  return Timestamp.fromDate(new Date(y, m - 1, d));
}

export default function ImportEmployees() {
  const toast = useToast();
  const { refresh } = useData();
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(null);
  const [progress, setProgress] = useState(0);
  const [existing, setExisting] = useState(null);
  const [force, setForce] = useState(false);

  const totalRows = DATA.reduce((n, r) => n + r.history.length, 0);

  const checkExisting = async () => {
    try {
      const c = await getCountFromServer(collection(db, "employees"));
      setExisting(c.data().count);
    } catch {
      setExisting(-1);
    }
  };

  const run = async () => {
    setRunning(true);
    setProgress(0);
    const uid = getAuth().currentUser?.uid ?? null;
    const actor = getAuth().currentUser?.displayName || getAuth().currentUser?.email || null;
    let empCount = 0;
    let rowCount = 0;
    const failed = [];

    for (const rec of DATA) {
      try {
        const e = rec.employee;
        const empDoc = {
          ...e,
          joinDate: isoToTs(e.joinDate),
          salaryStartDate: isoToTs(e.salaryStartDate),
          status: "active",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: uid,
          createdByName: actor,
          updatedByName: actor,
        };
        // strip undefined/null date keys the schema doesn't need
        Object.keys(empDoc).forEach((k) => empDoc[k] === undefined && delete empDoc[k]);

        const ref = await addDoc(collection(db, "employees"), empDoc);
        empCount++;

        for (const h of rec.history) {
          await addDoc(collection(db, "salaryHistory"), {
            employeeId: ref.id,
            employeeName: e.fullName,
            effectiveDate: isoToTs(h.effectiveDate),
            amount: h.amount ?? null,
            entryType: h.entryType || "increment",
            note: h.note || "",
            status: "active",
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: uid,
            createdByName: actor,
            updatedByName: actor,
          });
          rowCount++;
        }
      } catch (err) {
        failed.push(`${rec.employee.fullName}: ${err?.code || "error"}`);
      }
      setProgress((p) => p + 1);
    }

    // One summary audit entry rather than ~190 individual ones.
    try {
      await logAction({
        action: "create",
        entity: "employee",
        entityId: "bulk-import",
        entityName: `Spreadsheet import (${empCount} employees, ${rowCount} salary rows)`,
      });
    } catch {
      /* non-critical */
    }

    await refresh();
    setDone({ empCount, rowCount, failed });
    setRunning(false);
    toast.success(`Imported ${empCount} employees`);
  };

  return (
    <div className="space-y-5">
      <Link to="/employees" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft size={15} /> Back to Employees
      </Link>
      <h1 className="text-2xl font-semibold text-slate-900">Import employees from spreadsheet</h1>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <p className="text-sm text-slate-600">
          Ready to import <strong>{DATA.length} employees</strong> and{" "}
          <strong>{totalRows} salary history rows</strong> parsed from
          “NGD Developers Salary Status”.
        </p>

        <div className="mt-4 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-3 text-sm text-amber-800">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            This writes directly to your live database and is <strong>not reversible</strong> in one
            click. Run it <strong>once</strong>. If you run it twice you'll get duplicates (you'd
            have to archive/delete them by hand).
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            onClick={checkExisting}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Check existing employees
          </button>
          {existing != null && (
            <span className="text-sm text-slate-600">
              {existing < 0
                ? "Could not read count."
                : `Currently ${existing} employee record(s) in the database.`}
            </span>
          )}
        </div>

        {existing > 0 && !done && (
          <label className="mt-3 flex items-center gap-2 text-sm text-red-700">
            <input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} />
            There are already employees — import anyway (may create duplicates)
          </label>
        )}

        <div className="mt-5">
          <button
            onClick={run}
            disabled={running || done || (existing > 0 && !force)}
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Upload size={16} />
            {running ? `Importing… ${progress}/${DATA.length}` : "Run import"}
          </button>
        </div>

        {done && (
          <div className="mt-5 rounded-lg bg-green-50 px-3 py-3 text-sm text-green-800">
            <div className="flex items-center gap-2 font-medium">
              <CheckCircle2 size={16} /> Import complete
            </div>
            <div className="mt-1">
              {done.empCount} employees and {done.rowCount} salary rows created.
            </div>
            {done.failed.length > 0 && (
              <div className="mt-2 text-red-700">
                Failed: {done.failed.join("; ")}
              </div>
            )}
            <div className="mt-2">
              <Link to="/employees" className="font-medium text-indigo-600 hover:underline">
                Go to Employees →
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
