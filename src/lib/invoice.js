import { CURRENCY_BY_TYPE } from "../config/invoiceFields";

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const currencyFor = (clientType) =>
  CURRENCY_BY_TYPE[clientType] ?? CURRENCY_BY_TYPE.international;

// Money is formatted with the locale that matches the currency, so Indian
// invoices get lakh/crore grouping (1,00,000) and USD gets 100,000.
export function formatMoney(amount, clientType) {
  const c = currencyFor(clientType);
  const n = Number(amount);
  if (!Number.isFinite(n)) return `${c.symbol}0.00`;
  return `${c.symbol}${n.toLocaleString(c.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const lineAmount = (item) =>
  round2((Number(item?.quantity) || 0) * (Number(item?.rate) || 0));

// Single source of truth for invoice maths — used by the form (live preview),
// the saved document, and the printed invoice.
export function calcTotals(items = [], taxRate = 0) {
  const subtotal = round2(items.reduce((sum, it) => sum + lineAmount(it), 0));
  const taxAmount = round2((subtotal * (Number(taxRate) || 0)) / 100);
  return { subtotal, taxAmount, total: round2(subtotal + taxAmount) };
}

// Sequential per calendar year: INV-2026-001. Derived from the invoices already
// loaded in memory. Fine for a single-admin tool; two simultaneous creates could
// theoretically collide, which the duplicate check in InvoiceForm guards against.
export function nextInvoiceNumber(invoices = [], date = new Date()) {
  const year = date.getFullYear();
  const prefix = `INV-${year}-`;
  let max = 0;
  for (const inv of invoices) {
    const num = String(inv?.invoiceNumber ?? "");
    if (!num.startsWith(prefix)) continue;
    const seq = parseInt(num.slice(prefix.length), 10);
    if (Number.isFinite(seq) && seq > max) max = seq;
  }
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}

// Billing type comes from the client's own Region field. Clients created before
// that field existed fall back to their country, so nothing breaks.
export function clientTypeFor(client) {
  if (client?.clientRegion === "indian" || client?.clientRegion === "international")
    return client.clientRegion;
  return String(client?.country ?? "").trim().toLowerCase() === "india"
    ? "indian"
    : "international";
}

// Country as it should appear on paper. Indian clients don't pick one in the
// form, so it's implied here too as a safety net for older records.
export const clientCountryOf = (client) =>
  client?.country || (client?.clientRegion === "indian" ? "India" : "");

// Multi-line postal address built from the client's address fields, blanks skipped.
export function clientAddressLines(client) {
  const cityLine = [client?.city, client?.state, client?.postalCode].filter(Boolean).join(", ");
  return [
    client?.addressLine1,
    client?.addressLine2,
    cityLine,
    clientCountryOf(client),
  ].filter(Boolean);
}
