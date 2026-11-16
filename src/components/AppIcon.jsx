import { useState } from "react";
import { AppWindow } from "lucide-react";

// Renders an app icon (from the app's Icon URL field) with a graceful placeholder
// fallback. `info` is { icon } | null.
export default function AppIcon({ info, size = 36 }) {
  const [broken, setBroken] = useState(false);
  const px = { width: size, height: size };

  if (info?.icon && !broken) {
    return (
      <img
        src={info.icon}
        alt=""
        loading="lazy"
        onError={() => setBroken(true)}
        style={px}
        className="shrink-0 rounded-lg border border-slate-200 object-cover"
      />
    );
  }
  return (
    <div
      style={px}
      className="flex shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-400"
    >
      <AppWindow size={size * 0.5} />
    </div>
  );
}
