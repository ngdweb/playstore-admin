# Play Admin — Google Play Account & App Admin Panel

_Last updated: 2026-07-31 14:12_

## Project Overview

Private internal admin panel for managing multiple Google Play / App Store accounts and the apps
published under each, plus a client CRM, an employee & salary register, and a public-facing-style
portfolio view. Web only (SPA, desktop-first, responsive down to mobile).

No monetization — internal tool for NGD/Ngendev. Not part of a multi-project workspace; this repo is
standalone. Built to a fixed constraint: **Firebase Spark (free) tier only** — no Cloud Functions, no
Cloud Storage, no file uploads. Every feature must work client-side or it doesn't ship.

## Tech Stack

- **React 19.2** + **Vite 8.1** — JavaScript (JSX) only, no TypeScript
- **Tailwind CSS 4.3** via `@tailwindcss/vite` (no config file; `src/index.css` is just `@import "tailwindcss"`)
- **react-router-dom 7.18** — routing
- **firebase 12.16** — Firestore + Auth (Email/Password) + Hosting. These three services only.
- **lucide-react 1.24** — icons (note: brand icons like `Figma` do **not** exist)
- **date-fns 4.4** — date formatting
- **papaparse 5.5** — CSV export
- **oxlint 1.71** — linting
- **State management:** React Context only — no Redux/Zustand. Three providers wrap the app in
  `main.jsx`: `AuthProvider` → `ToastProvider` → `DataProvider`.

## Project Structure

```
├── firebase.json               # Hosting (dist/, SPA rewrite) + Firestore rules/indexes paths
├── firestore.rules             # ALL real security lives here — per-collection, permission-driven
├── firestore.indexes.json      # Intentionally empty — filtering is client-side, no composite indexes
├── .env                        # VITE_FB_* Firebase config (gitignored; .env.example is the template)
├── .Codex/launch.json         # Dev server defs: vite-dev :5173, vite-preview :4173
└── src/
    ├── main.jsx                # Entry; nests Auth → Toast → Data providers inside BrowserRouter
    ├── App.jsx                 # All routes + per-route permission guards
    ├── firebase.js             # SDK init; exports firebaseConfig, auth, db
    ├── config/                 # ⭐ FIELD CONFIGS — the heart of the app (see Conventions)
    │   ├── accountFields.js        # ACCOUNT_FIELDS, STORE_OPTIONS (android/ios)
    │   ├── appFields.js            # APP_FIELDS, APP_STATUS_OPTIONS, APP_PLATFORM_OPTIONS
    │   ├── portfolioAppFields.js   # PORTFOLIO_APP_FIELDS — standalone client apps/websites
    │   ├── clientFields.js         # CLIENT_FIELDS, SOURCE_OPTIONS, GOT_THROUGH_OPTIONS
    │   ├── clientProjectFields.js  # CLIENT_PROJECT_FIELDS + type/store/platform/status options
    │   ├── employeeFields.js       # EMPLOYEE_FIELDS, POSITION_OPTIONS, EMPLOYEE_STATUS_OPTIONS
    │   ├── salaryHistoryFields.js  # SALARY_HISTORY_FIELDS, SALARY_ENTRY_TYPE_OPTIONS
    │   └── countries.js            # COUNTRIES list for the `country` field type
    ├── context/
    │   ├── AuthContext.jsx     # Auth state + users/{uid} profile; syncs displayName to Auth profile
    │   ├── DataContext.jsx     # Loads active docs once per session; lazy-loads archived on demand
    │   └── ToastContext.jsx    # Top-right toasts (success/error)
    ├── hooks/
    │   └── usePermissions.js   # can() / isFieldVisible() / visibleFields() + LEGACY_VIEW_DEFAULT
    ├── lib/
    │   ├── firestoreHelpers.js # All writes: create/update/archive/delete + denormalization sync
    │   ├── audit.js            # logAction() + diff() — every write is logged
    │   ├── filters.js          # applyFilters() in-memory search/filter/sort engine + distinct()
    │   ├── dates.js            # Timestamp ↔ "yyyy-MM-dd" input ↔ "dd MMM yyyy" display
    │   ├── exportCsv.js        # CSV export honoring visible (permitted) fields
    │   └── createSubUser.js    # Secondary-app trick: create a user without logging the admin out
    ├── components/
    │   ├── EntityForm.jsx      # ⭐ Generic form — renders any field config, handles showIf logic
    │   ├── DataTable.jsx       # ⭐ Generic table — leadingColumns/columns/extraColumns/actions
    │   ├── Sidebar.jsx         # Nav (permission-filtered) + Change password + Sign out
    │   ├── Layout.jsx          # Fixed 220px sidebar; hamburger drawer under 768px
    │   ├── ProtectedRoute.jsx  # Guards: signed-in, adminOnly, requireView="<entity>"
    │   ├── FilterBar.jsx       # Config-driven filters: select / boolean / dateRange + search
    │   ├── Badge.jsx           # BoolBadge (YES/NO), StatusBadge (live/in_review/…)
    │   ├── AppIcon.jsx         # Renders app iconUrl with placeholder fallback
    │   ├── ChangePasswordModal.jsx, ConfirmDialog.jsx, StatCard.jsx, Spinner.jsx
    ├── pages/                  # One file per screen (see Features below)
    └── data/employeeImport.json # 56 employees + 130 salary rows parsed from the salary sheet
```

## Features & Screens

- **Login** (`pages/Login.jsx`) — email/password, "Forgot password?" (reset email). No signup. Rejects
  any Auth user without an active `users/{uid}` doc.
- **Dashboard** (`pages/Dashboard.jsx`) — Total Accounts/Apps + verified, collaboration and app-status
  breakdowns. Archived counts are admin-only (`getCountFromServer`). Users with only Portfolio/NGD Apps
  access get totals derived from the apps shared with them (distinct `accountId` — no accounts read).
- **Accounts** (`AccountsList/AccountDetail/AccountForm.jsx`) — CRUD + archive, search, filters, CSV.
  Detail shows a health dot (both/one/neither verified) and the account's apps with edit/archive.
  Account name must be unique (hard block).
- **Apps** (`AppsList/AppDetail/AppForm.jsx`) — **card grid** (Portfolio-style), filters incl. Store,
  Platform, collaboration, AdMob, date ranges, Active/Archived (admin-only). Detail has a redesigned
  header (icon, badges), link chips, grouped sections, and a **Next Version Tasks** checklist stored on
  the app doc (`versionTasks`). Hard blocks: duplicate app name within an account, duplicate App URL.
- **Portfolio** (`pages/Portfolio.jsx`) — merged view of account apps + standalone **client apps/websites**
  (`portfolioApps` collection, admin CRUD in a modal, hard delete). Filters: search, platform
  (Android/Apple/Web), type (All/Account/Client), account dropdown. Per-user visibility via
  `portfolioUserIds`.
- **NGD Apps** (`pages/NgdApps.jsx`) — same card view but **account apps only** (no client work).
  Gated by its own `ngdApps` view permission; off by default.
- **Clients & Projects** (`ClientsList/ClientDetail/ClientForm/ProjectsList/ProjectForm.jsx`) — client
  CRM with many projects each. Creating a client jumps straight to Add Project. Project `store` field
  only shows when type = App.
- **Employees** (`EmployeesList/EmployeeDetail/EmployeeForm.jsx`) — register with position, employment
  type (fresher/experienced), qualification, addresses, status. Defaults to Active-only in the list.
  Detail has an unlimited **salary history** (stipend/initial/increment/mid-increment) with per-step
  delta, and `recalcEmployeeSalary()` keeps `salary` in sync after any change.
- **Import Employees** (`pages/ImportEmployees.jsx`) — ⚠️ **one-time** admin tool at `/import-employees`,
  not in the sidebar. Writes 56 employees + 130 salary rows from `src/data/employeeImport.json`.
  **TODO: delete this page + the JSON once the import is confirmed done.**
- **Users** (`UsersList/UserForm.jsx`) — admin-only. Create sub-user (without logging admin out), edit
  the permission matrix, send password reset, disable/enable, delete the user record. Also assigns
  Portfolio account-apps and client-apps per user.
- **Audit Log** (`pages/AuditLog.jsx`) — admin-only, reverse-chronological, `limit(100)` + Load more,
  filter by entity/date. Shows field-level diffs.
- **Archived** (`pages/Archived.jsx`) — **admin-only**. Tabs: Accounts, Apps, Clients, Projects,
  Employees. Restore or permanently delete (delete is only permitted on already-archived records).

## Backend Integration

Firebase only — no REST API of our own.

- **Project:** `playstore-admin-7c363` · Live at `https://playstore-admin-7c363.web.app`
- **Config:** `.env` (`VITE_FB_*`, read in `src/firebase.js`). The web API key is not a secret; all
  security is in `firestore.rules`.
- **Auth flow:** Email/Password → `AuthContext` fetches `users/{uid}` → rejects if missing or
  `status !== "active"` → signs out with "Access denied". Sub-users are created client-side via a
  **secondary Firebase app instance** (`lib/createSubUser.js`) so the admin's session survives.
- **Collections:** `users`, `accounts`, `apps`, `portfolioApps`, `clients`, `clientProjects`,
  `employees`, `salaryHistory`, `auditLogs`.
- **Permission model:** `users/{uid}.permissions[entity][action]` where entity ∈
  `accounts | apps | clients | employees | portfolio | ngdApps` and action ∈
  `view | create | edit | archive`. Rules call `get()` on the user doc (no custom claims — Spark tier).
  `portfolio`/`ngdApps` are view-only UI gates and have no rules of their own.
- **Row-level sharing:** `portfolioUserIds` array on `apps`/`portfolioApps` — enforced in rules, so a
  sub-user can genuinely only read the records shared with them.

## Conventions

**Hard rules — these are followed everywhere:**

1. **Config-driven fields.** Never hardcode a field in a component. Add it to the relevant
   `src/config/*Fields.js` array and it automatically appears in the form, detail view, table column,
   CSV export and permission matrix. Field types supported by `EntityForm`: `text`, `email`, `url`,
   `textarea`, `boolean`, `number`, `date`, `select`, `country`, `accountRef`, `clientRef`,
   `employeeRef`. Flags: `required`, `inTable`, `sensitive` (pre-hidden for new sub-users),
   `showIf` + optional `showIfValue`, `storeAware`.
2. **Never hard-delete business records.** Use `status: "active" | "archived"`. The only permitted hard
   deletes are: `portfolioApps` (showcase entries), `salaryHistory` rows (correctable), sub-user
   records, and archived records deleted from the Archived screen.
3. **Free-tier cost rules.** Load lists once into `DataContext`; do all search/filter/sort in memory via
   `lib/filters.js`. Never `getDocs()` a collection just to count it — use `getCountFromServer()`.
   Never use `onSnapshot` on a whole collection. Call `refresh()` after writes.
4. **Denormalize + sync.** Apps carry `accountName`/`storeType`; projects carry `clientName`; salary rows
   carry `employeeName`. Renaming a parent MUST batch-update its children — that's what `updateAccount`,
   `updateClient`, `updateEmployee` are for. Don't use plain `updateEntity` for those.
5. **Every write is audited** via `logAction()`; updates pass a `diff()`.
6. **Permissions in the UI**: gate buttons with `can(entity, action)` and fields with
   `visibleFields(entity, FIELDS)` / `isFieldVisible`. Hidden fields must not be rendered *or*
   overwritten on save.
7. **Styling:** Tailwind utility classes inline. Palette: `slate` neutrals, `indigo-600` accent,
   `rounded-xl`/`rounded-2xl` cards, `border-slate-200`, `text-sm`. Booleans render as YES/NO pills —
   never raw `true`/`false`. Dates display as `dd MMM yyyy`.
8. **Dates** are stored as Firestore `Timestamp` and converted only through `lib/dates.js`.
9. **Mobile numbers and similar are strings**, never numbers (leading `+`/zeros must survive).

## Testing notes

- **There are no automated tests** — no test runner, no test files. `npm run lint` (oxlint) is the only
  static check beyond the build.
- **Verification is manual**, and most of it *requires being logged in*: the app redirects to `/login`,
  so screens can't be inspected without credentials. Standard loop used so far: `npm run build` (catches
  bad imports — e.g. it caught a non-existent `Figma` lucide icon), then dynamically importing the
  changed module in the browser to confirm it loads, then a manual click-through.
- **Gotchas:**
  - Vite HMR errors persist in the console buffer after a file is deleted/renamed — they look alarming
    but are stale. A successful production build is the reliable signal.
  - `lucide-react` has **no brand icons** (`Figma`, etc.); the build fails on `MISSING_EXPORT`.
  - Permission changes only take effect for a user after their profile reloads (re-login).
  - Firestore rejects a *query* it can't prove is safe — adding a rules condition (e.g.
    `status == 'active'`) breaks any existing query that doesn't filter on it. This is why archived
    records are hidden in the UI rather than in the rules.

## Build & Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build → dist/
npm run preview    # serve the built output on :4173
npm run lint       # oxlint

firebase deploy --only hosting              # deploy the app
firebase deploy --only firestore:rules      # deploy rules only
firebase deploy                             # both
```

Firebase CLI must be logged in as an account with access to `playstore-admin-7c363`
(check with `firebase login:list` — a wrong account causes "Failed to get Firebase project").

## Version Control

**Not a git repository.** No remote, no commit history — files are edited in place and deployed
directly to Firebase Hosting. If versioning is wanted, `git init` + a first commit is step one
(`.gitignore` already exists and correctly excludes `.env`, `node_modules`, `dist`, `.firebase`).

## Current Status

**Live and in daily-usable shape** at `https://playstore-admin-7c363.web.app`.

Working end-to-end: login/logout, password change + reset, admin & sub-user management with the full
permission matrix, Accounts CRUD, Apps CRUD (card grid + redesigned detail + version tasks), Portfolio
(account + client apps, per-user sharing), NGD Apps, Clients & Projects CRM, Employees + salary history,
audit log, archived/restore/delete, CSV export throughout.

Everything in this session's work is **built, deployed and verified** (production build + module-load
check on each change). Nothing is left half-finished mid-edit.

Not working / not built: no automated tests; no automatic app metadata fetch (icons are entered
manually via the `iconUrl` field); lead management was built then reverted; the one-time employee
import page is still wired up at `/import-employees` and should be deleted once the import is
confirmed. Data-entry gaps remain (see Remaining Tasks): most accounts have no Store set and most
apps have no `iconUrl`, so Store badges/filters and card icons show placeholders until filled in.

## Progress Log

### 2026-07-31
- Redesigned the **App Detail** screen: icon-led header with status/store/platform badges, long URLs
  replaced by compact link chips, fields grouped into Release / Collaboration / Monetization cards,
  empty fields hidden. Fixed a build failure from importing a non-existent `Figma` lucide icon.
- Made **Archived admin-only** (sidebar + route guard), and removed the Active/Archived filter from the
  Apps and Projects lists for sub-users so the restriction can't be bypassed.
- Added the **NGD Apps** screen (account apps only, Portfolio-style) with a new view-only `ngdApps`
  permission, defaulting to off.
- Made **Portfolio** permission-gated too, with a `LEGACY_VIEW_DEFAULT` fallback in `usePermissions` so
  existing sub-users (whose stored profile has no `portfolio` key) don't silently lose access.
- Dashboard: archived cards restricted to admins (also saves 2 reads for sub-users); added totals for
  users who only have Portfolio/NGD Apps access, derived from the denormalized `accountId` on the apps
  shared with them — no accounts read, no rules change.
- Added an **account dropdown filter** to Portfolio and a **Store filter** to the Apps list.
- Removed all live store-metadata fetching code (`storeInfo.js`, `useStoreInfo.js`,
  `play-proxy-worker.js`) after adding the manual `iconUrl` field. Reason: Google Play has no API and
  blocks CORS; every public proxy tested was dead (413/timeouts), and the user declined adding a server
  (Cloudflare Worker / Apps Script / Vercel). Apple's iTunes lookup API did work, but manual icon URLs
  now cover both stores.
- Added duplicate protection: hard blocks on duplicate account name, duplicate app name within an
  account, and duplicate App URL.
- Renamed the account Store label `iOS` → **Apple** (stored value stays `ios`); added a Store column to
  the Apps list and aligned the Portfolio badge/filter to match.
- Wrote this `AGENTS.md` from a full read of the codebase (all source files + rules + configs).
- **NGD Apps cards now open the store listing** in a new tab instead of the app detail. The card is a
  real `<a href>` (so ⌘/middle-click works); apps with no `appUrl` fall back to opening the detail
  screen and show a greyed "No store URL" cue. `src/pages/NgdApps.jsx` — see the `CardShell` component.

## Remaining Tasks

1. Delete `src/pages/ImportEmployees.jsx`, `src/data/employeeImport.json` and the `/import-employees`
   route once the spreadsheet import is confirmed complete.
2. Mark imported employees who have left as **Left** (with leaving dates) — all 56 imported as Active.
3. Remove `localhost` from Firebase Console → Authentication → Settings → Authorized domains now that
   the app is public.
4. Fill in `iconUrl` for existing apps (Android especially — right-click the Play Store icon → Copy
   image address).
5. Set the **Store** (Android/Apple) on every account so apps inherit it and the Store filter/badges
   populate.
6. Decide whether to `git init` this project for version history.
7. Optional: consider whether archived-record hiding should be enforced in `firestore.rules` rather than
   only in the UI (requires reworking the `portfolioUserIds` query first).

## Decisions Made (settled — don't re-litigate)

- **App icons: manual `iconUrl` field, no live fetching.** Google Play has no public API and blocks
  CORS; every public proxy tested was dead (corsproxy 413, allorigins/codetabs timeouts). Apple's
  iTunes lookup API *did* work, but the user declined adding any server (Cloudflare Worker, Node host,
  Apps Script, Firebase Blaze), so all fetch code was deleted in favour of pasting an icon URL once.
- **Archived hiding is UI-level, not rules-level.** Enforcing `status == 'active'` in `firestore.rules`
  would break the Portfolio's `portfolioUserIds` query (Firestore rejects queries it can't prove safe).
  Consistent with the build spec's §7.2 stance for trusted internal staff.
- **Permission defaults:** `portfolio` defaults **on** (it was previously visible to everyone, so
  `LEGACY_VIEW_DEFAULT` in `usePermissions.js` keeps existing sub-users working until an admin saves
  them); `ngdApps` defaults **off** since it's new.
- **Duplicate protection is in-memory (UI-level).** Catches accidental double-entry, but is not a DB
  constraint — archived records and simultaneous writes can still slip through. Accepted for a 2–10
  person tool.
- **Lead management: reverted.** A full module (pipeline board, follow-ups, analytics, convert-to-client)
  was built and then removed at the user's request. Don't rebuild without asking.
- **Hosting URL stays `playstore-admin-7c363.web.app`.** `playstore-admin` is taken globally; the user
  declined both a renamed second site and a custom domain.
- **Card click targets differ by screen, on purpose.** NGD Apps cards open the **store listing**
  (it's a showcase); Portfolio and Apps-list cards open the **app detail** with a separate store link
  inside. Don't "unify" these without asking.

## Pending Decisions

_(none open — add as they come up)_

---

NEXT SESSION: Confirm the employee spreadsheet import has been run, then delete
`src/pages/ImportEmployees.jsx`, `src/data/employeeImport.json`, and the `/import-employees` route in
`src/App.jsx` (line ~70) — start from `src/App.jsx`.
