// Your own business details, printed on every invoice. Stored in Firestore at
// settings/company and edited from the Business Profile screen (admin only).
// src/config/companyInfo.js only supplies the initial defaults.
export const COMPANY_FIELDS = [
  { key: "businessName", label: "Business Name", type: "text", required: true },
  { key: "logoUrl",      label: "Logo URL",      type: "url" },
  { key: "email",        label: "Email",         type: "email" },
  { key: "phone",        label: "Phone",         type: "text" },
  { key: "website",      label: "Website",       type: "url" },
  { key: "gstin",        label: "GSTIN",         type: "text" },
  { key: "pan",          label: "PAN",           type: "text" },
  { key: "addressText",  label: "Business Address", type: "textarea" },

  // Bank transfer
  { key: "bankAccountName",   label: "Account Holder Name", type: "text" },
  { key: "bankAccountNumber", label: "Account Number",      type: "text" },
  { key: "bankName",          label: "Bank Name",           type: "text" },
  { key: "bankBranch",        label: "Branch",              type: "text" },
  { key: "ifsc",              label: "IFSC Code",           type: "text" },
  { key: "swift",             label: "SWIFT / BIC",         type: "text" },
  { key: "iban",              label: "IBAN",                type: "text" },

  // Other ways to get paid
  { key: "upiId",         label: "UPI ID",            type: "text" },
  { key: "paypalEmail",   label: "PayPal",            type: "text" },
  { key: "wiseDetails",   label: "Wise",              type: "text" },
  { key: "payoneerEmail", label: "Payoneer",          type: "text" },
  { key: "paymentLink",   label: "Payment Link",      type: "url" },
  { key: "otherPayment",  label: "Other Payment Info", type: "textarea" },

];

// Which fields appear under each heading on the Business Profile screen.
export const COMPANY_SECTIONS = [
  {
    title: "Business details",
    hint: "Printed at the top of every invoice.",
    keys: ["businessName", "logoUrl", "email", "phone", "website", "gstin", "pan", "addressText"],
  },
  {
    title: "Bank transfer",
    hint: "Leave any row blank to keep it off the invoice.",
    keys: ["bankAccountName", "bankAccountNumber", "bankName", "bankBranch", "ifsc", "swift", "iban"],
  },
  {
    title: "Other payment methods",
    hint: "UPI, PayPal, Wise and similar — blanks are hidden.",
    keys: ["upiId", "paypalEmail", "wiseDetails", "payoneerEmail", "paymentLink", "otherPayment"],
  },
];
