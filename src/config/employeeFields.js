// Roles seen across the salary sheet, normalized into a picklist.
export const POSITION_OPTIONS = [
  { value: "android",           label: "Android" },
  { value: "ios",               label: "iOS" },
  { value: "flutter",           label: "Flutter" },
  { value: "web_developer",     label: "Web Developer" },
  { value: "php",               label: "PHP" },
  { value: "react",             label: "React" },
  { value: "designer",          label: "Designer" },
  { value: "graphic_design",    label: "Graphic Design" },
  { value: "digital_marketing", label: "Digital Marketing" },
  { value: "bde",               label: "BDE" },
  { value: "qa",                label: "QA" },
  { value: "other",             label: "Other" },
];

export const EMPLOYMENT_TYPE_OPTIONS = [
  { value: "fresher",     label: "Fresher" },
  { value: "experienced", label: "Experienced" },
];

export const EMPLOYEE_STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "notice", label: "On Notice" },
  { value: "left",   label: "Left" },
];

export const EMPLOYEE_FIELDS = [
  { key: "fullName",          label: "Full Name",          type: "text",   required: true, inTable: true },
  { key: "position",          label: "Position",           type: "select", options: POSITION_OPTIONS, inTable: true },
  { key: "employeeStatus",    label: "Employee Status",    type: "select", options: EMPLOYEE_STATUS_OPTIONS, inTable: true },
  { key: "leavingDate",       label: "Leaving Date",       type: "date",   showIf: "employeeStatus", showIfValue: "left" },

  { key: "companyEmail",      label: "Company Email",      type: "email",  inTable: true },
  { key: "personalEmail",     label: "Personal Email",     type: "email" },
  { key: "mobileNumber",      label: "Mobile Number",      type: "text",   inTable: true },
  { key: "birthDate",         label: "Birthdate",          type: "date" },

  { key: "qualification",     label: "Qualification",      type: "text",   inTable: true },
  { key: "passingYear",       label: "Passing Year",       type: "text" },
  { key: "percentage",        label: "Percentage / CGPA",  type: "text" },

  { key: "joinDate",          label: "Join Date",          type: "date",   inTable: true },
  { key: "employmentType",    label: "Fresher / Experienced", type: "select", options: EMPLOYMENT_TYPE_OPTIONS, inTable: true },
  { key: "hasStipend",        label: "Stipend",            type: "boolean", showIf: "employmentType", showIfValue: "fresher" },
  { key: "stipendAmount",     label: "Stipend Amount",     type: "number", sensitive: true, showIf: "hasStipend" },
  { key: "experienceYears",   label: "Experience (years)", type: "text",   showIf: "employmentType", showIfValue: "experienced" },
  { key: "trainingMonths",    label: "Training (months)",  type: "number" },

  { key: "salaryStartDate",   label: "Salary Start Date",  type: "date" },
  { key: "salary",            label: "Current Salary",     type: "number", sensitive: true, inTable: true },
  { key: "nextIncrementDate", label: "Next Increment Due", type: "date",   inTable: true },

  { key: "currentAddress",    label: "Current Address",    type: "textarea" },
  { key: "permanentAddress",  label: "Permanent Address",  type: "textarea" },
  { key: "notes",             label: "Notes",              type: "textarea" },
];
