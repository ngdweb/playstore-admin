export default function StatCard({ label, value, sub, large = false, accent }) {
  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${
        large ? "sm:p-6" : ""
      }`}
    >
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div
        className={`mt-1 font-semibold ${accent ?? "text-slate-900"} ${
          large ? "text-4xl" : "text-2xl"
        }`}
      >
        {value}
      </div>
      {sub != null && <div className="mt-1 text-xs text-slate-400">{sub}</div>}
    </div>
  );
}
