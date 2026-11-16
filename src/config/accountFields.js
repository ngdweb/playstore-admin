// `ios` stays as the stored value; only the display label changes.
export const STORE_OPTIONS = [
  { value: "android", label: "Android" },
  { value: "ios",     label: "Apple" },
];

export const ACCOUNT_FIELDS = [
  { key: "accountName",     label: "Account Name",     type: "text",     required: true, inTable: true },
  { key: "accountProfile",  label: "Account Profile",  type: "text" },
  { key: "storeType",       label: "Store",            type: "select",   options: STORE_OPTIONS, inTable: true },
  // storeAware: label + placeholder adapt to the account's own Store (Android/iOS).
  { key: "storeUrl",        label: "Store URL",        type: "url",      storeAware: true },
  { key: "createdEmail",    label: "Created Email",    type: "email",    inTable: true },
  { key: "accessEmail",     label: "Access Email",     type: "email" },
  { key: "paymentProfile",  label: "Payment Profile",  type: "text",     sensitive: true },
  // These three booleans render together on one compact row (see EntityForm).
  { key: "accountVerified", label: "Account Verified", type: "boolean",  inTable: true },
  { key: "paymentVerified", label: "Payment Verified", type: "boolean",  inTable: true },
  { key: "vps",             label: "VPS",              type: "boolean",  inTable: true },
  { key: "vpsName",         label: "VPS Name",         type: "text",     showIf: "vps" },
  { key: "mobileNumber",    label: "Mobile Number",    type: "text",     sensitive: true, inTable: true },
  { key: "card",            label: "Card",             type: "text",     sensitive: true },
  { key: "createdPc",       label: "Created PC",       type: "text" },
  { key: "pc",              label: "Access PC",        type: "text" },
  { key: "createdInternet", label: "Created Internet", type: "text" },
  { key: "internet",        label: "Access Internet",  type: "text" },
  { key: "notes",           label: "Notes",            type: "textarea" },
];
