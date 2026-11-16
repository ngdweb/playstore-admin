// Client-side filter + search + sort engine. This is why we stay on the free tier:
// lists are loaded once into DataContext and everything below runs in memory.
export function applyFilters(rows, { search, searchKeys = [], equals = {}, ranges = {}, sort }) {
  let out = rows;

  // exact-match dropdowns; "" or "all" means no filter
  for (const [key, val] of Object.entries(equals)) {
    if (val === "" || val === "all" || val === undefined || val === null) continue;
    const v = val === "true" ? true : val === "false" ? false : val;
    out = out.filter((r) => {
      const rv = r[key];
      if (rv === v) return true;
      // <select> always yields a string, so compare numeric fields by value
      // (e.g. SDK version stored as 35 vs the option value "35").
      return typeof rv === "number" && String(rv) === String(v);
    });
  }

  // date ranges: { appCreation: { from: Date, to: Date } }
  for (const [key, range] of Object.entries(ranges)) {
    const { from, to } = range || {};
    if (from) out = out.filter((r) => toDate(r[key]) && toDate(r[key]) >= from);
    if (to) {
      const end = endOfDay(to);
      out = out.filter((r) => toDate(r[key]) && toDate(r[key]) <= end);
    }
  }

  // substring search across the given keys
  if (search?.trim()) {
    const q = search.trim().toLowerCase();
    out = out.filter((r) =>
      searchKeys.some((k) => String(r[k] ?? "").toLowerCase().includes(q))
    );
  }

  if (sort?.key) {
    const dir = sort.dir === "desc" ? -1 : 1;
    out = [...out].sort((a, b) => {
      const av = sortVal(a[sort.key]);
      const bv = sortVal(b[sort.key]);
      return av > bv ? dir : av < bv ? -dir : 0;
    });
  }

  return out;
}

function toDate(v) {
  return v?.toDate ? v.toDate() : v instanceof Date ? v : null;
}
function endOfDay(d) {
  const e = new Date(d);
  e.setHours(23, 59, 59, 999);
  return e;
}
function sortVal(v) {
  if (v?.toMillis) return v.toMillis();
  if (typeof v === "string") return v.toLowerCase();
  return v ?? "";
}

// Build dropdown options from values actually present in the data.
export const distinct = (rows, key) =>
  [...new Set(rows.map((r) => r[key]).filter(Boolean))].sort();
