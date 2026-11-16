import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Pencil, Archive, Download, Eye, EyeOff } from "lucide-react";
import { INVOICE_STATUS_OPTIONS } from "../config/invoiceFields";
import { resolveCompany } from "../lib/companyProfile";
import { useData } from "../context/DataContext";
import { useToast } from "../context/ToastContext";
import { setStatus } from "../lib/firestoreHelpers";
import { formatMoney, currencyFor } from "../lib/invoice";
import { formatDate } from "../lib/dates";
import ConfirmDialog from "../components/ConfirmDialog";

// Standard declaration for zero-rated exports under LUT/Bond.
const EXPORT_DECLARATION =
  "SUPPLY MEANT FOR EXPORT UNDER BOND OR LETTER OF UNDERTAKING WITHOUT PAYMENT OF INTEGRATED TAX";

const STATUS_STYLES = {
  draft: "bg-slate-100 text-slate-600",
  sent: "bg-blue-100 text-blue-700",
  paid: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

export default function InvoiceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { invoices, companyProfile, refresh } = useData();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  // Off by default so the client copy never shows ₹ by accident; flip it on to
  // print the copy for the CA.
  const [showInr, setShowInr] = useState(false);

  const inv = invoices.find((i) => i.id === id);

  if (!inv) {
    return (
      <div className="space-y-4">
        <Back />
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
          Invoice not found (it may be archived).
        </div>
      </div>
    );
  }

  const cur = currencyFor(inv.clientType);
  const statusLabel =
    INVOICE_STATUS_OPTIONS.find((o) => o.value === inv.invoiceStatus)?.label ?? inv.invoiceStatus;

  // No PDF library: the browser's own print dialog renders the invoice to PDF
  // using the @media print rules in index.css (see .print-area / .no-print).
  // Browsers seed the "Save as PDF" filename from document.title, so swap it to
  // "<invoice number> - <client name>" for the duration of the dialog.
  const download = () => {
    const clean = (s) =>
      String(s ?? "")
        .replace(/[\\/:*?"<>|]/g, "") // characters filenames can't contain
        .replace(/\s+/g, " ")
        .trim();
    const fileName =
      [clean(inv.invoiceNumber), clean(inv.clientName)].filter(Boolean).join(" - ") || "Invoice";

    const previousTitle = document.title;
    const restore = () => {
      document.title = previousTitle;
      window.removeEventListener("afterprint", restore);
    };

    document.title = fileName;
    window.addEventListener("afterprint", restore);
    window.print();
    // Fallback for browsers that don't fire `afterprint` — by this point the
    // dialog has already read the title.
    setTimeout(restore, 2000);
  };

  const archive = async () => {
    setConfirming(false);
    try {
      await setStatus("invoices", inv.id, inv.invoiceNumber, "archived");
      await refresh();
      toast.success("Invoice archived");
      navigate("/invoices");
    } catch {
      toast.error("Failed to archive");
    }
  };

  const co = resolveCompany(companyProfile);
  const bankRows = co.paymentRows;
  const canShowInr = inv.clientType === "international" && inv.inrTotal != null;
  // Whitespace-only notes shouldn't reserve a column on the printed invoice.
  const hasNotes = !!String(inv.notes ?? "").trim();

  // GST place of supply: exports outside India are coded 97-Other Territory.
  const countryOfSupply =
    inv.clientCountry || (inv.clientType === "indian" ? "India" : "—");
  const isIndia = String(countryOfSupply).trim().toLowerCase() === "india";
  const placeOfSupply = isIndia ? "India" : "97-Other Territory";

  return (
    <div className="space-y-5">
      {/* Screen-only toolbar */}
      <div className="no-print space-y-4">
        <Back />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold text-slate-900">{inv.invoiceNumber}</h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                STATUS_STYLES[inv.invoiceStatus] ?? "bg-slate-100 text-slate-600"
              }`}
            >
              {statusLabel}
            </span>
          </div>
          <div className="flex gap-2">
            {canShowInr && (
              <button
                onClick={() => setShowInr((v) => !v)}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium ${
                  showInr
                    ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                    : "border-slate-300 text-slate-600 hover:bg-slate-50"
                }`}
                title="Include the ₹ total on the printed invoice"
              >
                {showInr ? <Eye size={15} /> : <EyeOff size={15} />}
                ₹ total {showInr ? "shown" : "hidden"}
              </button>
            )}
            <button
              onClick={download}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Download size={15} /> Download PDF
            </button>
            <button
              onClick={() => navigate(`/invoices/${id}/edit`)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <Pencil size={15} /> Edit
            </button>
            <button
              onClick={() => setConfirming(true)}
              className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              <Archive size={15} /> Archive
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-400">
          “Download PDF” opens your browser’s print dialog — choose <strong>Save as PDF</strong> as the
          destination.
        </p>
      </div>

      {/* ── Printable invoice ─────────────────────────────────────────────── */}
      <div className="print-area rounded-2xl border border-slate-200 bg-white p-8 text-slate-800">
        {/* Title */}
        <div className="pb-3 text-center text-2xl font-bold uppercase tracking-widest text-slate-900">
          Invoice
        </div>

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-6 border-t border-slate-200 pt-4 pb-4">
          <div>
            {co.logoUrl && (
              <img
                src={co.logoUrl}
                alt=""
                className="mb-3 h-12 w-auto object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
            )}
            <h2 className="text-xl font-bold text-slate-900">{co.name}</h2>
            {co.addressLines.map((l) => (
              <div key={l} className="text-sm text-slate-500">
                {l}
              </div>
            ))}
            <div className="mt-1 text-sm text-slate-500">
              {[co.email, co.phone, co.website].filter(Boolean).join(" · ")}
            </div>
            {co.gstin && <div className="mt-1 text-sm text-slate-500">GSTIN: {co.gstin}</div>}
            {co.pan && <div className="text-sm text-slate-500">PAN: {co.pan}</div>}
          </div>

          <div className="text-right">
            <div className="text-base font-bold text-slate-900">{inv.invoiceNumber}</div>
            {/* inline-grid keeps the block flush right, while both labels start
                at the same left edge and both dates line up in the next column. */}
            <div className="mt-2 inline-grid grid-cols-[auto_auto] gap-x-2 text-sm text-slate-600">
              <span className="text-left font-bold text-slate-800">Date:</span>
              <span className="text-left">{formatDate(inv.invoiceDate) || "—"}</span>
              {inv.dueDate && (
                <>
                  <span className="text-left font-bold text-slate-800">Due:</span>
                  <span className="text-left">{formatDate(inv.dueDate)}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Supply details — required on Indian GST invoices. */}
        <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-1 border-t border-slate-200 py-2.5 text-center text-sm text-slate-600">
          <span>
            <span className="font-bold text-slate-800">Place of supply</span> {placeOfSupply}
          </span>
          <span>
            <span className="font-bold text-slate-800">Country of Supply</span> {countryOfSupply}
          </span>
        </div>

        {/* Bill to */}
        <div className="border-t border-slate-200 py-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Bill to</div>
          <div className="mt-1 text-base font-semibold text-slate-900">{inv.clientName || "—"}</div>
          {inv.clientCompany && <div className="text-sm text-slate-600">{inv.clientCompany}</div>}

          {/* Older invoices predate the address snapshot, so fall back to country. */}
          {(inv.clientAddressLines?.length
            ? inv.clientAddressLines
            : [inv.clientCountry].filter(Boolean)
          ).map((line, i) => (
            <div key={i} className="text-sm text-slate-500">
              {line}
            </div>
          ))}

          {(inv.clientEmail || inv.clientPhone) && (
            <div className="mt-1 text-sm text-slate-500">
              {[inv.clientEmail, inv.clientPhone].filter(Boolean).join(" · ")}
            </div>
          )}
          {inv.clientGstNumber && (
            <div className="mt-1 text-sm text-slate-500">GSTIN: {inv.clientGstNumber}</div>
          )}
          {inv.clientTaxId && (
            <div className="mt-1 text-sm text-slate-500">Tax ID: {inv.clientTaxId}</div>
          )}
        </div>

        {/* Items */}
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-slate-200 text-left text-xs uppercase tracking-wide text-slate-800">
              <th className="py-2 text-left font-bold">Description</th>
              <th className="w-20 py-2 text-center font-bold">Qty</th>
              <th className="w-32 py-2 text-center font-bold">Rate</th>
              <th className="w-32 py-2 text-center font-bold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {(inv.items ?? []).map((it, i) => (
              <tr key={i} className="border-b border-slate-100">
                <td className="py-2 pr-3 text-left align-top">{it.description}</td>
                <td className="py-2 text-center align-top">{it.quantity}</td>
                <td className="py-2 text-center align-top">
                  {formatMoney(it.rate, inv.clientType)}
                </td>
                <td className="py-2 text-center align-top font-medium">
                  {formatMoney(it.amount, inv.clientType)}
                </td>
              </tr>
            ))}
            {(inv.items ?? []).length === 0 && (
              <tr>
                <td colSpan={4} className="py-6 text-center text-slate-400">
                  No line items.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Totals */}
        <div className="avoid-break mt-4 flex justify-end">
          <dl className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="font-medium">{formatMoney(inv.subtotal, inv.clientType)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">
                {cur.taxLabel} ({inv.taxRate ?? 0}%)
              </dt>
              <dd className="font-medium">{formatMoney(inv.taxAmount, inv.clientType)}</dd>
            </div>
            <div className="flex justify-between border-t-2 border-slate-300 pt-2 text-base">
              <dt className="font-bold text-slate-900">Total</dt>
              <dd className="font-bold text-slate-900">
                {formatMoney(inv.total, inv.clientType)}
              </dd>
            </div>

            {/* Accountant's copy only — toggled from the toolbar above. */}
            {canShowInr && showInr && (
              <div className="flex justify-between border-t border-dashed border-slate-300 pt-2">
                <dt className="text-slate-500">Total in INR</dt>
                <dd className="font-semibold text-slate-800">
                  {formatMoney(inv.inrTotal, "indian")}
                </dd>
              </div>
            )}
          </dl>
        </div>

        {/* Standard export declaration. */}
        <div className="avoid-break mt-4 border-t border-slate-200 pt-3 text-center text-sm font-medium uppercase leading-snug text-slate-700">
          {EXPORT_DECLARATION}
        </div>

        {/* Payment details + notes.
            Deliberately NOT `avoid-break`: keeping this tall block unsplittable
            made the browser push it to the next page, leaving a blank band above. */}
        {(bankRows.length > 0 || co.otherPayment || hasNotes) && (
          <div className="mt-4 grid grid-cols-1 gap-6 border-t border-slate-200 pt-4 sm:grid-cols-2">
            {bankRows.length > 0 && (
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Payment details
                </div>
                <dl className="mt-2 space-y-1 text-sm">
                  {bankRows.map(([label, value]) => (
                    <div key={label} className="flex gap-2">
                      <dt className="text-slate-500">{label}:</dt>
                      <dd className="font-medium text-slate-700">{value}</dd>
                    </div>
                  ))}
                </dl>
                {co.otherPayment && (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                    {co.otherPayment}
                  </p>
                )}
              </div>
            )}
            {bankRows.length === 0 && co.otherPayment && (
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Payment details
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{co.otherPayment}</p>
              </div>
            )}
            {hasNotes && (
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Notes
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{inv.notes}</p>
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirming}
        title="Archive invoice?"
        message={`"${inv.invoiceNumber}" will be moved to Archived.`}
        confirmLabel="Archive"
        danger
        onConfirm={archive}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}

const Back = () => (
  <Link
    to="/invoices"
    className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
  >
    <ArrowLeft size={15} /> Back to Invoices
  </Link>
);
