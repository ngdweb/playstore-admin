import { Timestamp } from "firebase/firestore";
import { format } from "date-fns";

// Firestore Timestamp | Date | null  ->  "yyyy-MM-dd" for <input type="date">
export function tsToInputValue(v) {
  const d = v?.toDate ? v.toDate() : v instanceof Date ? v : null;
  if (!d) return "";
  return format(d, "yyyy-MM-dd");
}

// "yyyy-MM-dd" (from a date input) -> Firestore Timestamp | null
export function inputValueToTs(str) {
  if (!str) return null;
  // Parse as local date at midnight to avoid TZ drift.
  const [y, m, d] = str.split("-").map(Number);
  if (!y || !m || !d) return null;
  return Timestamp.fromDate(new Date(y, m - 1, d));
}

// Firestore Timestamp | Date | null -> "dd MMM yyyy" for display
export function formatDate(v) {
  const d = v?.toDate ? v.toDate() : v instanceof Date ? v : null;
  if (!d) return "";
  return format(d, "dd MMM yyyy");
}
