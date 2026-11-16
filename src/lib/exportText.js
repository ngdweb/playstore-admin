import { format } from "date-fns";

// Plain-text counterpart to exportCsv. Callers pass ready-made lines so each
// screen owns its own layout; this only handles the blob + download, with the
// same `<name>-<date>.txt` filename convention as the CSV export.
export function exportText(lines, filename) {
  const blob = new Blob([lines.join("\n") + "\n"], { type: "text/plain;charset=utf-8;" });
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(blob),
    download: `${filename}-${format(new Date(), "yyyy-MM-dd")}.txt`,
  });
  a.click();
  URL.revokeObjectURL(a.href);
}
