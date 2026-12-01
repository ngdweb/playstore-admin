import { Check } from "lucide-react";

// A round multi-select toggle shown on the top-right of app/portfolio cards.
// It stops the click from bubbling AND prevents the default so it never triggers
// the card's own behaviour — important on NGD Apps, where the whole card is an
// <a> to the store listing. Used by AppsList, Portfolio and NgdApps together with
// an "Open selected" button that opens each ticked card's detail in a new tab.
export default function SelectCircle({ selected, onToggle, disabled = false, title, className = "" }) {
  return (
    <button
      type="button"
      disabled={disabled}
      title={title ?? (disabled ? "Can’t select" : selected ? "Deselect" : "Select")}
      aria-pressed={selected}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        if (!disabled) onToggle();
      }}
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
        disabled
          ? "cursor-not-allowed border-slate-200 bg-slate-100 text-transparent"
          : selected
          ? "border-indigo-600 bg-indigo-600 text-white"
          : "border-slate-300 bg-white text-transparent hover:border-indigo-400"
      } ${className}`}
    >
      <Check size={12} strokeWidth={3} />
    </button>
  );
}
