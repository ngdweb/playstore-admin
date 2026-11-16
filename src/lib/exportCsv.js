import Papa from "papaparse";
import { format } from "date-fns";

// Pass `visibleFields(entity, FIELDS)` as `fields` so exports respect permissions.
export function exportCsv(rows, fields, filename) {
  const data = rows.map((r) =>
    Object.fromEntries(
      fields.map((f) => {
        let v = r[f.key];
        if (v?.toDate) v = format(v.toDate(), "dd MMM yyyy");
        if (typeof v === "boolean") v = v ? "YES" : "NO";
        return [f.label, v ?? ""];
      })
    )
  );
  const blob = new Blob([Papa.unparse(data)], { type: "text/csv;charset=utf-8;" });
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(blob),
    download: `${filename}-${format(new Date(), "yyyy-MM-dd")}.csv`,
  });
  a.click();
  URL.revokeObjectURL(a.href);
}
