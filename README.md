# Play Admin — Google Play Account & App Admin Panel

A private internal admin panel for managing Google Play Console accounts and their
apps. React + Vite + Firebase (Spark free tier only: Firestore, Auth, Hosting).

Built to `BUILD-SPEC-play-console-admin-panel.md`.

## Local development

```bash
npm install
npm run dev        # http://localhost:5173
```

The app loads with placeholder Firebase config, so the UI renders but **Login won't
connect** until you add real credentials (below).

## 1. Firebase project setup (one time)

1. [console.firebase.google.com](https://console.firebase.google.com) → **Add project**.
   Stay on the **Spark (free)** plan. **Do not attach a billing account.**
2. **Build → Authentication → Get started → Email/Password → Enable.** Disable all
   other sign-in providers.
3. **Build → Firestore Database → Create database** (production mode).
4. **Project settings → Your apps → Web (`</>`)** → register an app → copy the
   `firebaseConfig` values.
5. Copy `.env.example` to `.env` and fill in the six values:

```
VITE_FB_API_KEY=...
VITE_FB_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FB_PROJECT_ID=your-project
VITE_FB_STORAGE_BUCKET=your-project.appspot.com
VITE_FB_MSG_SENDER_ID=...
VITE_FB_APP_ID=...
```

> The web API key is **not a secret** — all security lives in `firestore.rules`.

## 2. Deploy security rules

```bash
firebase login
firebase use --add          # select your project
firebase deploy --only firestore:rules
```

## 3. Create the first admin (one time, by hand)

1. **Authentication → Users → Add user** → email + password → copy the **UID**.
2. **Firestore → Start collection** `users` → Document ID = **that UID** → fields:

| Field | Type | Value |
|---|---|---|
| email | string | you@company.com |
| displayName | string | Admin |
| role | string | admin |
| status | string | active |
| permissions | map | (leave empty — admins ignore it) |

3. Log in. You now have full access and can create sub-users from the UI.

## 4. Build & deploy the app

```bash
npm run build
firebase deploy
```

Live at `https://<project-id>.web.app`.

## Free-tier guardrails

- Never attach a billing account (no card = no possible charge).
- After go-live, remove `localhost` from **Auth → Settings → Authorized domains**.
- Check **Console → Usage** monthly.

## Project structure

- `src/config/` — field configs. **Adding a field here adds it everywhere**
  (table column, form input, detail row, permission checkbox).
- `src/lib/` — Firestore helpers, audit, filters, CSV, sub-user creation.
- `src/context/` — Auth, cached Data, Toasts.
- `src/pages/` — one file per screen.
- `firestore.rules` — the real access control.
