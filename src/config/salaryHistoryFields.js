// One row per salary event. Replaces the sheet's fixed "1st…7th" increment
// columns with an unlimited, structured history.
export const SALARY_ENTRY_TYPE_OPTIONS = [
  { value: "stipend",       label: "Stipend" },
  { value: "initial",       label: "Initial Salary" },
  { value: "increment",     label: "Increment" },
  { value: "mid_increment", label: "Mid Increment" },
];

export const SALARY_HISTORY_FIELDS = [
  { key: "employeeId",    label: "Employee",       type: "employeeRef", required: true, inTable: true },
  { key: "effectiveDate", label: "Effective Date", type: "date",   required: true, inTable: true },
  { key: "amount",        label: "Amount",         type: "number", required: true, sensitive: true, inTable: true },
  { key: "entryType",     label: "Type",           type: "select", options: SALARY_ENTRY_TYPE_OPTIONS, inTable: true },
  { key: "note",          label: "Note",           type: "text",   inTable: true },
];
