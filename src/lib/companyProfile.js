import { COMPANY } from "../config/companyInfo";

// Labels for the "Payment details" block, in print order.
const PAYMENT_ROWS = [
  ["Account name", "bankAccountName"],
  ["Account number", "bankAccountNumber"],
  ["Bank", "bankName"],
  ["Branch", "bankBranch"],
  ["IFSC", "ifsc"],
  ["SWIFT / BIC", "swift"],
  ["IBAN", "iban"],
  ["UPI", "upiId"],
  ["PayPal", "paypalEmail"],
  ["Wise", "wiseDetails"],
  ["Payoneer", "payoneerEmail"],
  ["Pay online", "paymentLink"],
];

// Seed values for a brand-new Business Profile, taken from the old config file
// so the first save starts from whatever was already there.
export function seedFromConfig() {
  const b = COMPANY.bank ?? {};
  return {
    businessName: COMPANY.name ?? "",
    addressText: (COMPANY.addressLines ?? []).filter(Boolean).join("\n"),
    email: COMPANY.email ?? "",
    phone: COMPANY.phone ?? "",
    website: COMPANY.website ?? "",
    gstin: COMPANY.gstin ?? "",
    pan: COMPANY.pan ?? "",
    bankAccountName: b.accountName ?? "",
    bankAccountNumber: b.accountNumber ?? "",
    bankName: b.bankName ?? "",
    ifsc: b.ifsc ?? "",
    swift: b.swift ?? "",
    upiId: b.upi ?? "",
  };
}

// Normalise the saved profile (or the config fallback) into exactly what the
// printed invoice needs. Blank values are dropped so nothing prints empty.
export function resolveCompany(profile) {
  const p = profile && Object.keys(profile).length ? profile : seedFromConfig();

  const addressLines = String(p.addressText ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  const paymentRows = PAYMENT_ROWS.map(([label, key]) => [label, p[key]]).filter(
    ([, value]) => value
  );

  return {
    name: p.businessName || "",
    logoUrl: p.logoUrl || "",
    addressLines,
    email: p.email || "",
    phone: p.phone || "",
    website: p.website || "",
    gstin: p.gstin || "",
    pan: p.pan || "",
    paymentRows,
    otherPayment: p.otherPayment || "",
    isConfigured: !!p.businessName,
  };
}
