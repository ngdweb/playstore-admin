// Indian clients bill in ₹ with GST; everyone else bills in $ with plain tax.
export const CLIENT_TYPE_OPTIONS = [
  { value: "indian", label: "Indian (₹ / GST)" },
  { value: "international", label: "International ($ / Tax)" },
];

export const INVOICE_STATUS_OPTIONS = [
  { value: "draft",     label: "Draft" },
  { value: "sent",      label: "Sent" },
  { value: "paid",      label: "Paid" },
  { value: "cancelled", label: "Cancelled" },
];

export const CURRENCY_BY_TYPE = {
  indian: { code: "INR", symbol: "₹", locale: "en-IN", taxLabel: "GST" },
  international: { code: "USD", symbol: "$", locale: "en-US", taxLabel: "Tax" },
};

// Applied when the billing type is chosen or changed. Export of services is
// normally zero-rated, so international invoices start at 0%.
export const DEFAULT_TAX_RATE = {
  indian: 18,
  international: 0,
};

// Used for the list table columns and CSV export. The invoice FORM is custom
// (line items are an array, which EntityForm can't render) — see InvoiceForm.jsx.
export const INVOICE_FIELDS = [
  { key: "invoiceNumber", label: "Invoice #",   type: "text",   inTable: true },
  { key: "clientName",    label: "Client",      type: "text",   inTable: true },
  { key: "clientType",    label: "Type",        type: "select", options: CLIENT_TYPE_OPTIONS, inTable: true },
  { key: "invoiceDate",   label: "Date",        type: "date",   inTable: true },
  { key: "dueDate",       label: "Due Date",    type: "date",   inTable: true },
  { key: "total",         label: "Total",       type: "number", inTable: true },
  { key: "invoiceStatus", label: "Status",      type: "select", options: INVOICE_STATUS_OPTIONS, inTable: true },
  { key: "notes",         label: "Notes",       type: "textarea" },
];
