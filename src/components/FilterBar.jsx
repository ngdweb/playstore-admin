import { Search, X } from "lucide-react";

const ctrlCls =
  "rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500";

// Config-driven filter bar. `filters` items:
//  { type: "select",    key, label, options: [{value,label}] }   // an "All" is prepended
//  { type: "boolean",   key, label }                              // All / Yes / No
//  { type: "dateRange", key, label }                              // from / to date inputs
export default function FilterBar({
  search,
  onSearch,
  searchPlaceholder = "Search…",
  filters = [],
  values,
  onChange,
  onClear,
  resultCount,
  totalCount,
}) {
  return (
    <div className="mb-4 rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-end gap-3">
        {onSearch && (
          <div className="relative">
            <Search size={15} className="absolute left-2.5 top-2.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder={searchPlaceholder}
              className={`${ctrlCls} pl-8 min-w-[200px]`}
            />
          </div>
        )}

        {filters.map((f) => (
          <div key={f.key} className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-500">{f.label}</label>
            {f.type === "select" && (
              <select
                className={ctrlCls}
                value={values[f.key] ?? "all"}
                onChange={(e) => onChange(f.key, e.target.value)}
              >
                <option value="all">All</option>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            )}

            {f.type === "pills" && (
              <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
                {[{ value: "all", label: "All" }, ...f.options].map((o) => {
                  const active = (values[f.key] ?? "all") === o.value;
                  return (
                    <button
                      key={o.value}
                      type="button"
                      onClick={() => onChange(f.key, o.value)}
                      className={`rounded-md px-3 py-1 text-sm font-medium ${
                        active ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500 hover:text-slate-700"
                      }`}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            )}

            {f.type === "boolean" && (
              <select
                className={ctrlCls}
                value={values[f.key] ?? "all"}
                onChange={(e) => onChange(f.key, e.target.value)}
              >
                <option value="all">All</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            )}

            {f.type === "dateRange" && (
              <div className="flex items-center gap-1">
                <input
                  type="date"
                  className={ctrlCls}
                  value={values[f.key]?.from ?? ""}
                  onChange={(e) =>
                    onChange(f.key, { ...values[f.key], from: e.target.value })
                  }
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  className={ctrlCls}
                  value={values[f.key]?.to ?? ""}
                  onChange={(e) => onChange(f.key, { ...values[f.key], to: e.target.value })}
                />
              </div>
            )}
          </div>
        ))}

        <button
          onClick={onClear}
          className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-500 hover:bg-slate-100"
        >
          <X size={14} />
          Clear all filters
        </button>
      </div>

      {resultCount != null && (
        <div className="mt-2 text-xs text-slate-500">
          Showing {resultCount} of {totalCount}
        </div>
      )}
    </div>
  );
}
