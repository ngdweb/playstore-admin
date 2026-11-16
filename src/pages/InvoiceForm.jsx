import { useMemo, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import {
  CLIENT_TYPE_OPTIONS,
  INVOICE_STATUS_OPTIONS,
  DEFAULT_TAX_RATE,
} from "../config/invoiceFields";
import { useData } from "../context/DataContext";
import { useToast } from "../context/ToastContext";
import { createEntity, updateEntity } from "../lib/firestoreHelpers";
import { tsToInputValue, inputValueToTs } from "../lib/dates";
import {
  calcTotals,
  lineAmount,
  formatMoney,
  currencyFor,
  nextInvoiceNumber,
  clientTypeFor,
  clientAddressLines,
  clientCountryOf,
} from "../lib/invoice";

const inp =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500";

const blankItem = () => ({ description: "", quantity: 1, rate: "" });

// Invoices need an editable array of line items with live totals, which the
// generic EntityForm can't express — so this form is purpose-built.
export default function InvoiceForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { invoices, clients, refresh } = useData();
  const toast = useToast();

  const existing = isEdit ? invoices.find((i) => i.id === id) : null;
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});

  const [form, setForm] = useState(() => ({
    invoiceNumber: existing?.invoiceNumber ?? nextInvoiceNumber(invoices),
    clientId: existing?.clientId ?? "",
    clientType: existing?.clientType ?? "international",
    invoiceDate: tsToInputValue(existing?.invoiceDate) || todayInput(),
    dueDate: tsToInputValue(existing?.dueDate) || "",
    taxRate: existing?.taxRate ?? DEFAULT_TAX_RATE.international,
    // Manually-entered ₹ total — international invoices only, for the CA copy.
    inrTotal: existing?.inrTotal ?? "",
    invoiceStatus: existing?.invoiceStatus ?? "draft",
    notes: existing?.notes ?? "",
  }));
  const [items, setItems] = useState(() =>
    existing?.items?.length ? existing.items.map((i) => ({ ...i })) : [blankItem()]
  );

  const set = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  // Changing the billing type also resets the tax rate to that type's default
  // (18% GST for Indian, 0% for international). Typing a custom rate afterwards
  // sticks until the type changes again.
  const setClientType = (clientType) =>
    setForm((f) => ({
      ...f,
      clientType,
      taxRate: DEFAULT_TAX_RATE[clientType] ?? 0,
      inrTotal: clientType === "indian" ? "" : f.inrTotal,
    }));

  // Picking a client applies their Region — ₹/GST for Indian, $/Tax otherwise.
  // The Billing Type dropdown stays editable so an admin can override per invoice.
  const onClientChange = (clientId) => {
    const c = clients.find((x) => x.id === clientId);
    const nextType = c ? clientTypeFor(c) : form.clientType;
    setForm((f) => ({
      ...f,
      clientId,
      clientType: nextType,
      taxRate: nextType === f.clientType ? f.taxRate : DEFAULT_TAX_RATE[nextType] ?? 0,
      inrTotal: nextType === "indian" ? "" : f.inrTotal,
    }));
  };

  const cur = currencyFor(form.clientType);
  const totals = useMemo(() => calcTotals(items, form.taxRate), [items, form.taxRate]);
  // Entered by hand, so it's stored as-is (blank = no ₹ line on the invoice).
  const inrTotal =
    form.clientType === "international" && String(form.inrTotal).trim() !== ""
      ? Number(form.inrTotal)
      : null;

  const setItem = (idx, key, val) =>
    setItems((list) => list.map((it, i) => (i === idx ? { ...it, [key]: val } : it)));
  const addItem = () => setItems((list) => [...list, blankItem()]);
  const removeItem = (idx) =>
    setItems((list) => (list.length === 1 ? [blankItem()] : list.filter((_, i) => i !== idx)));

  if (isEdit && !existing) {
    return (
      <div className="space-y-4">
        <Back />
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
          Invoice not found.
        </div>
      </div>
    );
  }

  const save = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.invoiceNumber.trim()) errs.invoiceNumber = "Invoice number is required";
    if (!form.clientId) errs.clientId = "Select a client";
    if (!form.invoiceDate) errs.invoiceDate = "Invoice date is required";
    if (!items.some((it) => it.description.trim() && lineAmount(it) > 0))
      errs.items = "Add at least one line item with a description and amount";

    // Invoice numbers must be unique — they're the legal reference.
    const clash = invoices.find(
      (i) => i.id !== id && String(i.invoiceNumber).trim() === form.invoiceNumber.trim()
    );
    if (clash) errs.invoiceNumber = `Invoice ${clash.invoiceNumber} already exists`;

    setErrors(errs);
    if (Object.keys(errs).length) return;

    const client = clients.find((c) => c.id === form.clientId);
    const cleanItems = items
      .filter((it) => it.description.trim() || lineAmount(it) > 0)
      .map((it) => ({
        description: it.description.trim(),
        quantity: Number(it.quantity) || 0,
        rate: Number(it.rate) || 0,
        amount: lineAmount(it),
      }));

    const payload = {
      invoiceNumber: form.invoiceNumber.trim(),
      clientId: form.clientId,
      // Billing details are snapshotted onto the invoice so a later change to the
      // client record never rewrites an invoice that's already been issued.
      clientName: client?.name ?? "",
      clientCompany: client?.company ?? "",
      clientEmail: client?.email ?? "",
      clientPhone: client?.phone ?? "",
      clientCountry: clientCountryOf(client),
      clientAddressLines: client ? clientAddressLines(client) : [],
      clientGstNumber: client?.gstNumber ?? "",
      clientTaxId: client?.taxId ?? "",
      clientType: form.clientType,
      currency: cur.code,
      invoiceDate: inputValueToTs(form.invoiceDate),
      dueDate: inputValueToTs(form.dueDate),
      items: cleanItems,
      taxRate: Number(form.taxRate) || 0,
      subtotal: totals.subtotal,
      taxAmount: totals.taxAmount,
      total: totals.total,
      inrTotal: Number.isFinite(inrTotal) ? inrTotal : null,
      invoiceStatus: form.invoiceStatus,
      notes: form.notes.trim(),
    };

    setBusy(true);
    try {
      if (isEdit) {
        await updateEntity("invoices", id, payload, existing, payload.invoiceNumber);
        toast.success("Invoice updated");
        await refresh();
        navigate(`/invoices/${id}`);
      } else {
        const newId = await createEntity("invoices", payload, payload.invoiceNumber);
        toast.success("Invoice created");
        await refresh();
        navigate(`/invoices/${newId}`);
      }
    } catch {
      toast.error("Failed to save invoice");
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Back />
      <h1 className="text-2xl font-semibold text-slate-900">
        {isEdit ? "Edit Invoice" : "New Invoice"}
      </h1>

      <form onSubmit={save} className="space-y-5">
        {/* Header details */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Invoice Number" required error={errors.invoiceNumber}>
              <input
                className={inp}
                value={form.invoiceNumber}
                onChange={(e) => set("invoiceNumber", e.target.value)}
              />
            </Field>

            <Field label="Client" required error={errors.clientId}>
              <select
                className={inp}
                value={form.clientId}
                onChange={(e) => onClientChange(e.target.value)}
              >
                <option value="">— Select client —</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.country ? ` (${c.country})` : ""}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              label="Billing Type"
              hint="Auto-set from the client's country; override if needed."
            >
              <select
                className={inp}
                value={form.clientType}
                onChange={(e) => setClientType(e.target.value)}
              >
                {CLIENT_TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Status">
              <select
                className={inp}
                value={form.invoiceStatus}
                onChange={(e) => set("invoiceStatus", e.target.value)}
              >
                {INVOICE_STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Invoice Date" required error={errors.invoiceDate}>
              <input
                type="date"
                className={inp}
                value={form.invoiceDate}
                onChange={(e) => set("invoiceDate", e.target.value)}
              />
            </Field>

            <Field label="Due Date">
              <input
                type="date"
                className={inp}
                value={form.dueDate}
                onChange={(e) => set("dueDate", e.target.value)}
              />
            </Field>

            {/* International only: an optional ₹ figure you enter yourself, shown
                only on the copy you print for your CA. Doesn't affect the client's bill. */}
            {form.clientType === "international" && (
              <Field
                label="Total in INR (for CA)"
                hint="Optional. Enter the rupee amount yourself — you can toggle it on when printing the accountant's copy."
              >
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="e.g. 167000"
                  className={inp}
                  value={form.inrTotal}
                  onChange={(e) => set("inrTotal", e.target.value)}
                />
              </Field>
            )}
          </div>
        </div>

        {/* Line items */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700">Line items</h2>
            <span className="text-xs text-slate-400">Amounts in {cur.code}</span>
          </div>

          {errors.items && <p className="mb-2 text-xs text-red-500">{errors.items}</p>}

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="pb-2 font-medium">Description</th>
                  <th className="w-24 pb-2 text-right font-medium">Qty</th>
                  <th className="w-32 pb-2 text-right font-medium">Rate</th>
                  <th className="w-32 pb-2 text-right font-medium">Amount</th>
                  <th className="w-10 pb-2" />
                </tr>
              </thead>
              <tbody>
                {items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5 pr-2">
                      <input
                        className={inp}
                        placeholder="e.g. Android app development — Phase 1"
                        value={it.description}
                        onChange={(e) => setItem(idx, "description", e.target.value)}
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        className={`${inp} text-right`}
                        value={it.quantity}
                        onChange={(e) => setItem(idx, "quantity", e.target.value)}
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        className={`${inp} text-right`}
                        value={it.rate}
                        onChange={(e) => setItem(idx, "rate", e.target.value)}
                      />
                    </td>
                    <td className="py-1.5 pr-2 text-right font-medium text-slate-800">
                      {formatMoney(lineAmount(it), form.clientType)}
                    </td>
                    <td className="py-1.5 text-right">
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        title="Remove line"
                        className="rounded-lg p-1.5 text-slate-300 hover:bg-red-50 hover:text-red-500"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            type="button"
            onClick={addItem}
            className="mt-3 flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            <Plus size={15} /> Add line
          </button>

          {/* Live totals */}
          <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
            <dl className="w-full max-w-xs space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Subtotal</dt>
                <dd className="font-medium text-slate-800">
                  {formatMoney(totals.subtotal, form.clientType)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-slate-500">
                  {cur.taxLabel}
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={form.taxRate}
                    onChange={(e) => set("taxRate", e.target.value)}
                    className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-right text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <span className="text-slate-400">%</span>
                </dt>
                <dd className="font-medium text-slate-800">
                  {formatMoney(totals.taxAmount, form.clientType)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base">
                <dt className="font-semibold text-slate-900">Total</dt>
                <dd className="font-semibold text-indigo-700">
                  {formatMoney(totals.total, form.clientType)}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Notes */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <Field label="Notes" hint="Printed at the bottom of the invoice.">
            <textarea
              rows={3}
              className={inp}
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
            />
          </Field>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => navigate(isEdit ? `/invoices/${id}` : "/invoices")}
            className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {busy ? "Saving…" : isEdit ? "Save changes" : "Create invoice"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, required, hint, error, children }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}

function todayInput() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

const Back = () => (
  <Link
    to="/invoices"
    className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
  >
    <ArrowLeft size={15} /> Back to Invoices
  </Link>
);
