export const APP_STATUS_OPTIONS = [
  { value: "live",      label: "Live" },
  { value: "in_review", label: "In Review" },
  { value: "suspended", label: "Suspended" },
  { value: "removed",   label: "Removed" },
];

export const APP_PLATFORM_OPTIONS = [
  { value: "flutter",        label: "Flutter" },
  { value: "android_native", label: "Android Native" },
  { value: "ios_native",     label: "iOS Native" },
  { value: "react",          label: "React" },
];

// App vs Game. Existing apps (created before this field) have no `type`; the UI
// treats a missing value as "app", so every app still counts as one or the other.
export const APP_TYPE_OPTIONS = [
  { value: "app",  label: "App" },
  { value: "game", label: "Game" },
];

export const APP_FIELDS = [
  { key: "accountId",            label: "Account",               type: "accountRef", required: true, inTable: true },
  { key: "appName",              label: "App Name",              type: "text",    required: true, inTable: true },
  { key: "type",                 label: "Type",                  type: "select",  options: APP_TYPE_OPTIONS, required: true, inTable: true, hint: "App / Game" },
  // storeAware: label + placeholder adapt to the selected account's Store (Android/iOS).
  { key: "appUrl",               label: "App URL",               type: "url",     inTable: true, storeAware: true },
  { key: "iconUrl",              label: "Icon URL",              type: "url" },
  { key: "appVersion",           label: "App Version",           type: "text",    inTable: true },
  // storeOnly: rendered/saved only when the app's account is an Android store.
  { key: "sdkVersion",           label: "SDK Version",           type: "number",  storeOnly: "android", inTable: true },
  { key: "appStatus",            label: "App Status",            type: "select",  options: APP_STATUS_OPTIONS, inTable: true },
  { key: "platform",             label: "Platform",              type: "select",  options: APP_PLATFORM_OPTIONS, inTable: true },
  { key: "collaboration",        label: "Collaboration",         type: "boolean", inTable: true },
  { key: "collaborationCompany", label: "Collaboration Company", type: "text",    showIf: "collaboration", inTable: true },
  { key: "collaborationCountry", label: "Collaboration Country", type: "country", showIf: "collaboration", inTable: true },
  // Availability flags — distinct from `collaboration` above (which records an
  // EXISTING partnership). These mark the app as OPEN to offers, and surface as
  // badges on the NGD Apps showcase.
  { key: "openToCollab",         label: "Available for Collaboration", type: "boolean", inTable: true },
  { key: "openToSell",           label: "Available for Sale",          type: "boolean", inTable: true },
  { key: "appCreation",          label: "App Creation",          type: "date",    inTable: true },
  { key: "appUpdate",            label: "App Update",            type: "date",    inTable: true },
  { key: "admobAccount",         label: "AdMob Account",         type: "text",    sensitive: true, inTable: true },
  { key: "figmaUrl",             label: "Figma URL",             type: "url" },
  { key: "privacyUrl",           label: "Privacy URL",           type: "url" },
  { key: "websiteUrl",           label: "Website URL",           type: "url" },
  { key: "notes",                label: "Notes",                 type: "textarea" },
];
