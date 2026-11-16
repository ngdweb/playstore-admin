import { ArrowUp, ArrowDown } from "lucide-react";
import { BoolBadge, StatusBadge } from "./Badge";
import { formatDate } from "../lib/dates";
import { TableSkeleton } from "./Spinner";

// Render a single cell value based on the field config's `type`.
function renderCell(row, col) {
  const v = row[col.key];

  switch (col.type) {
    case "boolean":
      return <BoolBadge value={!!v} />;
    case "date":
      return v ? formatDate(v) : <span className="text-slate-300">—</span>;
    case "select":
      // App status uses colored pills.
      return col.key === "appStatus" ? (
        <StatusBadge value={v} />
      ) : (
        <span>{col.options?.find((o) => o.value === v)?.label ?? v ?? "—"}</span>
      );
    case "url":
      return v ? (
        <a
          href={v}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-indigo-600 hover:underline"
        >
          Link
        </a>
      ) : (
        <span className="text-slate-300">—</span>
      );
    case "accountRef":
      // Show the denormalized account name.
      return row.accountName || <span className="text-slate-300">—</span>;
    case "clientRef":
      // Show the denormalized client name.
      return row.clientName || <span className="text-slate-300">—</span>;
    case "employeeRef":
      return row.employeeName || <span className="text-slate-300">—</span>;
    case "number":
      return v != null && v !== ""
        ? Number(v).toLocaleString()
        : <span className="text-slate-300">—</span>;
    default:
      return v != null && v !== "" ? (
        String(v)
      ) : (
        <span className="text-slate-300">—</span>
      );
  }
}

export default function DataTable({
  columns,
  rows,
  loading = false,
  onRowClick,
  actions, // (row) => ReactNode
  sort, // { key, dir }
  onSort, // (key) => void
  sortableKeys = [],
  leadingColumns = [], // rendered before `columns` (e.g. an icon)
  extraColumns = [], // [{ label, render:(row)=>node, key }]
  emptyMessage = "No records found.",
}) {
  const allCols = [...leadingColumns, ...columns, ...extraColumns];

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
          <tr>
            {allCols.map((col) => {
              const sortable = sortableKeys.includes(col.key);
              return (
                <th
                  key={col.key}
                  className={`px-3 py-2.5 font-medium ${sortable ? "cursor-pointer select-none hover:text-slate-700" : ""}`}
                  onClick={sortable ? () => onSort(col.key) : undefined}
                >
                  <span className="inline-flex items-center gap-1">
                    {col.label}
                    {sortable && sort?.key === col.key && (
                      sort.dir === "desc" ? <ArrowDown size={12} /> : <ArrowUp size={12} />
                    )}
                  </span>
                </th>
              );
            })}
            {actions && <th className="px-3 py-2.5 text-right font-medium">Actions</th>}
          </tr>
        </thead>

        {loading ? (
          <TableSkeleton cols={allCols.length + (actions ? 1 : 0)} />
        ) : rows.length === 0 ? (
          <tbody>
            <tr>
              <td
                colSpan={allCols.length + (actions ? 1 : 0)}
                className="px-3 py-10 text-center text-slate-400"
              >
                {emptyMessage}
              </td>
            </tr>
          </tbody>
        ) : (
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={row.id}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`border-t border-slate-100 ${i % 2 ? "bg-slate-50/40" : ""} ${
                  onRowClick ? "cursor-pointer hover:bg-indigo-50/40" : ""
                }`}
              >
                {allCols.map((col) => (
                  <td key={col.key} className="px-3 py-2.5 text-slate-700">
                    {col.render ? col.render(row) : renderCell(row, col)}
                  </td>
                ))}
                {actions && (
                  <td
                    className="px-3 py-2.5 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex justify-end gap-1">{actions(row)}</div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        )}
      </table>
    </div>
  );
}
