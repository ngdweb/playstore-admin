// ⚠️ EDIT THESE — they print on every invoice.
// Changing them requires a redeploy (npm run build && firebase deploy --only hosting).
export const COMPANY = {
  name: "Ngendev Technolabs",
  addressLines: [
    "Add your street address",
    "City, State — PIN",
    "India",
  ],
  email: "billing@example.com",
  phone: "+91 00000 00000",
  website: "",
  gstin: "", // your GSTIN — leave blank to hide the line
  pan: "", // leave blank to hide

  // Printed in the "Payment details" block. Leave a value blank to hide its row.
  bank: {
    accountName: "",
    accountNumber: "",
    bankName: "",
    ifsc: "",
    swift: "", // for international transfers
    upi: "",
  },
};
