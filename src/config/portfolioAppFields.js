import { APP_STATUS_OPTIONS } from "./appFields";
import { STORE_OPTIONS } from "./accountFields";

// `app` is first so it's the default for a new entry (see Portfolio.jsx).
// App and Game both ship to a store; Website is the odd one out, which is why
// the store-only fields below accept either of the first two.
export const PORTFOLIO_TYPE_OPTIONS = [
  { value: "app",     label: "App" },
  { value: "game",    label: "Game" },
  { value: "website", label: "Website" },
];

const STORE_TYPES = ["app", "game"];

// Combined mobile + web tech stacks.
export const PORTFOLIO_TECH_OPTIONS = [
  { value: "native",       label: "Native" },
  { value: "flutter",      label: "Flutter" },
  { value: "react_native", label: "React Native" },
  { value: "laravel",      label: "Laravel" },
  { value: "react",        label: "React" },
  { value: "wordpress",    label: "WordPress" },
  { value: "codeigniter",  label: "CodeIgniter" },
  { value: "nodejs",       label: "Node.js" },
  { value: "other",        label: "Other" },
];

// Standalone "client" portfolio entries — an App or a Website developed for a
// client, not linked to any Google Play / App Store account.
export const PORTFOLIO_APP_FIELDS = [
  { key: "appName",    label: "Name",            type: "text",   required: true },
  { key: "clientName", label: "Client",          type: "text" },
  { key: "type",       label: "Type",            type: "select", options: PORTFOLIO_TYPE_OPTIONS, required: true, hint: "App / Game / Website" },
  { key: "storeType",  label: "Store",           type: "select", options: STORE_OPTIONS, showIf: "type", showIfValue: STORE_TYPES },
  { key: "platform",   label: "Platform / Tech", type: "select", options: PORTFOLIO_TECH_OPTIONS },
  { key: "appStatus",  label: "Status",          type: "select", options: APP_STATUS_OPTIONS },
  { key: "appVersion", label: "App Version",     type: "text",   showIf: "type", showIfValue: STORE_TYPES },
  { key: "appUrl",     label: "URL",             type: "url" },
  { key: "iconUrl",    label: "Icon URL",        type: "url" },
  { key: "notes",      label: "Notes",           type: "textarea" },
];
