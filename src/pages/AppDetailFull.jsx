import AppDetail from "./AppDetail";

// Standalone, sidebar-less wrapper around the normal App Detail screen. Used only
// for the "Full detail →" link on a compare page, so drilling in from a shared /
// full-screen compare stays full-screen. Normal /apps/:id navigation is unchanged
// and still renders inside the sidebar Layout.
export default function AppDetailFull() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <AppDetail compact />
      </div>
    </div>
  );
}
