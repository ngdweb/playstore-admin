import { Loader2 } from "lucide-react";

export default function Spinner({ className = "" }) {
  return (
    <div className={`flex items-center justify-center py-10 ${className}`}>
      <Loader2 className="animate-spin text-indigo-600" size={28} />
    </div>
  );
}

// Skeleton rows for tables (used instead of a full-page spinner in lists).
export function TableSkeleton({ cols = 5, rows = 6 }) {
  return (
    <tbody>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r} className="border-t border-slate-100">
          {Array.from({ length: cols }).map((_, c) => (
            <td key={c} className="px-3 py-3">
              <div className="h-3 w-full max-w-[140px] animate-pulse rounded bg-slate-200" />
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}
