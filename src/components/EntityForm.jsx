import { useState } from "react";
import { COUNTRIES } from "../config/countries";
import { tsToInputValue, inputValueToTs } from "../lib/dates";

// Generic form driven entirely by a field-config array.
// `fields` should already be permission-filtered (visibleFields) so hidden fields
// are never rendered and never overwritten on save.
export default function EntityForm({
  fields,
  initialData = {},
  accounts = [],
  clients = [],
  employees = [],
  submitting = false,
  submitLabel = "Save",
  onSubmit,
  onCancel,
}) {
  const [values, setValues] = useState(() => buildInitial(fields, initialData));
  const [errors, setErrors] = useState({});

  const setValue = (key, val) => setValues((v) => ({ ...v, [key]: val }));

  // Resolve the store platform for `storeAware` / `storeOnly` fields: from the
  // record's own storeType (account form) or the selected account's (app form).
  const resolveStore = () => {
    if (values.storeType) return values.storeType;
    const acc = accounts.find((a) => a.id === values.accountId);
    return acc?.storeType || "";
  };

  // A field is active unless a condition hides it:
  //   showIf (+ optional showIfValue) — depends on another field's value.
  //     showIfValue may be a single value or an array of accepted values
  //     (e.g. a portfolio field shown for both "app" and "game").
  //   storeOnly: "android" | "ios"    — only for apps on that store
  const isActive = (f) => {
    if (f.storeOnly && resolveStore() !== f.storeOnly) return false;
    if (!f.showIf) return true;
    if (f.showIfValue !== undefined)
      return Array.isArray(f.showIfValue)
        ? f.showIfValue.includes(values[f.showIf])
        : values[f.showIf] === f.showIfValue;
    return values[f.showIf] === true;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    for (const f of fields) {
      if (!isActive(f)) continue;
      if (f.required) {
        const v = values[f.key];
        const empty = f.type === "boolean" ? false : v == null || String(v).trim() === "";
        if (empty) errs[f.key] = `${f.label} is required`;
      }
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;

    onSubmit(buildOutput(fields, values, accounts, clients, employees, isActive));
  };

  // One field's label + input + error — shared by both layouts below.
  const renderField = (f) => {
    let label = f.label;
    let placeholder;
    if (f.storeAware) {
      const st = resolveStore();
      if (st === "android") {
        label = `${f.label} (Google Play)`;
        placeholder = "https://play.google.com/store/apps/...";
      } else if (st === "ios") {
        label = `${f.label} (App Store)`;
        placeholder = "https://apps.apple.com/...";
      } else {
        placeholder =
          "storeType" in values
            ? "Choose a Store (Android/iOS) above first"
            : "Select an account first to see the store URL format";
      }
    }
    return (
      <>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          {label}
          {f.required && <span className="text-red-500"> *</span>}
          {f.hint && <span className="ml-2 text-xs font-normal text-slate-400">{f.hint}</span>}
          {f.sensitive && (
            <span className="ml-2 text-xs font-normal text-amber-600">sensitive</span>
          )}
        </label>
        <Field
          field={f}
          value={values[f.key]}
          onChange={(val) => setValue(f.key, val)}
          accounts={accounts}
          clients={clients}
          employees={employees}
          placeholder={placeholder}
        />
        {errors[f.key] && <p className="mt-1 text-xs text-red-500">{errors[f.key]}</p>}
      </>
    );
  };

  // Group active fields: a run of consecutive booleans shares one compact row;
  // everything else flows in the normal 2-column grid.
  const blocks = [];
  for (const f of fields) {
    if (!isActive(f)) continue;
    const kind = f.type === "boolean" ? "bool" : "grid";
    const last = blocks[blocks.length - 1];
    if (last && last.kind === kind) last.items.push(f);
    else blocks.push({ kind, items: [f] });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {blocks.map((block, i) =>
        block.kind === "bool" ? (
          <div
            key={i}
            className="flex flex-wrap gap-x-10 gap-y-4 rounded-lg border border-slate-200 bg-slate-50/60 px-4 py-3"
          >
            {block.items.map((f) => (
              <div key={f.key}>{renderField(f)}</div>
            ))}
          </div>
        ) : (
          <div key={i} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {block.items.map((f) => (
              <div key={f.key} className={f.type === "textarea" ? "sm:col-span-2" : ""}>
                {renderField(f)}
              </div>
            ))}
          </div>
        )
      )}

      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {submitting ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

const inputCls =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500";

function Field({ field, value, onChange, accounts, clients, employees, placeholder }) {
  switch (field.type) {
    case "number":
      return (
        <input
          type="number"
          className={inputCls}
          value={value ?? ""}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      );

    case "textarea":
      return (
        <textarea
          rows={3}
          className={inputCls}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );

    case "boolean":
      return (
        <div className="flex gap-2">
          {[
            { label: "YES", val: true },
            { label: "NO", val: false },
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => onChange(opt.val)}
              className={`rounded-lg border px-4 py-2 text-sm font-medium ${
                value === opt.val
                  ? opt.val
                    ? "border-green-500 bg-green-50 text-green-700"
                    : "border-slate-400 bg-slate-100 text-slate-700"
                  : "border-slate-300 text-slate-500 hover:bg-slate-50"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      );

    case "date":
      return (
        <input
          type="date"
          className={inputCls}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );

    case "select":
      return (
        <select className={inputCls} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
          <option value="">— Select —</option>
          {field.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );

    case "country":
      return (
        <select className={inputCls} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
          <option value="">— Select —</option>
          {COUNTRIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      );

    case "accountRef":
      return (
        <select className={inputCls} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
          <option value="">— Select account —</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.accountName}
            </option>
          ))}
        </select>
      );

    case "clientRef":
      return (
        <select className={inputCls} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
          <option value="">— Select client —</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      );

    case "employeeRef":
      return (
        <select className={inputCls} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
          <option value="">— Select employee —</option>
          {employees.map((e) => (
            <option key={e.id} value={e.id}>
              {e.fullName}
            </option>
          ))}
        </select>
      );

    default:
      return (
        <input
          type={field.type === "email" ? "email" : field.type === "url" ? "url" : "text"}
          className={inputCls}
          value={value ?? ""}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}

// --- helpers -------------------------------------------------------------
function buildInitial(fields, data) {
  const out = {};
  for (const f of fields) {
    if (f.type === "boolean") out[f.key] = data[f.key] ?? false;
    else if (f.type === "date") out[f.key] = tsToInputValue(data[f.key]);
    else if (f.type === "accountRef") out[f.key] = data[f.key] ?? "";
    else out[f.key] = data[f.key] ?? "";
  }
  return out;
}

function buildOutput(fields, values, accounts, clients, employees, isActive) {
  const out = {};
  for (const f of fields) {
    // Clear showIf fields whose parent is off (only for fields the user can see).
    if (!isActive(f)) {
      if (f.type === "boolean") out[f.key] = false;
      else if (f.type === "date") out[f.key] = null;
      else if (f.type === "number") out[f.key] = null;
      else out[f.key] = "";
      continue;
    }
    if (f.type === "boolean") out[f.key] = !!values[f.key];
    else if (f.type === "date") out[f.key] = inputValueToTs(values[f.key]);
    else if (f.type === "number")
      out[f.key] = values[f.key] === "" || values[f.key] == null ? null : Number(values[f.key]);
    else if (f.type === "employeeRef") {
      out[f.key] = values[f.key];
      const emp = employees.find((x) => x.id === values[f.key]);
      out.employeeName = emp?.fullName ?? ""; // denormalized copy
    }
    else if (f.type === "accountRef") {
      out[f.key] = values[f.key];
      const acc = accounts.find((a) => a.id === values[f.key]);
      out.accountName = acc?.accountName ?? ""; // denormalized copy
      out.storeType = acc?.storeType ?? ""; // denormalized for portfolio platform filter
    } else if (f.type === "clientRef") {
      out[f.key] = values[f.key];
      const c = clients.find((x) => x.id === values[f.key]);
      out.clientName = c?.name ?? ""; // denormalized copy
    } else out[f.key] = typeof values[f.key] === "string" ? values[f.key].trim() : values[f.key];
  }
  return out;
}
