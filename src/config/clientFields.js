// Clients exist to be billed, so these fields mirror what an invoice needs.
// Region drives both the currency/tax on the invoice and which tax-identifier
// fields are shown below.
export const CLIENT_REGION_OPTIONS = [
  { value: "indian",        label: "Indian (₹ / GST)" },
  { value: "international", label: "International ($ / Tax)" },
];

export const CLIENT_FIELDS = [
  { key: "name",         label: "Client Name",   type: "text",   required: true, inTable: true },
  { key: "company",      label: "Company",       type: "text",   inTable: true },
  { key: "clientRegion", label: "Region",        type: "select", options: CLIENT_REGION_OPTIONS, required: true, inTable: true },
  { key: "email",        label: "Email",         type: "email",  inTable: true },
  { key: "phone",        label: "Mobile Number", type: "text",   inTable: true },

  // Billing address — printed in the invoice's "Bill to" block.
  { key: "addressLine1", label: "Address Line 1",     type: "text" },
  { key: "addressLine2", label: "Address Line 2",     type: "text" },
  { key: "city",         label: "City",               type: "text" },
  { key: "state",        label: "State / Province",   type: "text",    inTable: true },
  { key: "postalCode",   label: "Postal / ZIP Code",  type: "text" },
  // Indian clients don't pick a country — it's implied, and ClientForm stamps
  // "India" on save so the address and invoice snapshot stay complete.
  { key: "country",      label: "Country",            type: "country", inTable: true, showIf: "clientRegion", showIfValue: "international" },

  // Tax identifiers — shown per region.
  { key: "gstNumber",    label: "GST Number", type: "text", showIf: "clientRegion", showIfValue: "indian" },
  { key: "panNumber",    label: "PAN",        type: "text", showIf: "clientRegion", showIfValue: "indian" },
  { key: "taxId",        label: "Tax ID / VAT Number", type: "text", showIf: "clientRegion", showIfValue: "international" },

  { key: "notes",        label: "Notes",      type: "textarea" },
];
