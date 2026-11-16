// YES / NO pill and status pills. Never render raw true/false.
export function BoolBadge({ value }) {
  return value ? (
    <span className="inline-flex rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
      YES
    </span>
  ) : (
    <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
      NO
    </span>
  );
}

const STATUS_STYLES = {
  live: "bg-green-100 text-green-700",
  in_review: "bg-amber-100 text-amber-700",
  suspended: "bg-red-100 text-red-700",
  removed: "bg-slate-100 text-slate-500",
};
const STATUS_LABELS = {
  live: "Live",
  in_review: "In Review",
  suspended: "Suspended",
  removed: "Removed",
};

export function StatusBadge({ value }) {
  if (!value) return <span className="text-slate-400">—</span>;
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
        STATUS_STYLES[value] ?? "bg-slate-100 text-slate-500"
      }`}
    >
      {STATUS_LABELS[value] ?? value}
    </span>
  );
}

export default BoolBadge;
