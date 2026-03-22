import * as XLSX from "xlsx";

export const PEOPLE_IMPORT_COLUMNS = [
  "firstName",
  "lastName",
  "email",
  "password",
  "phone",
  "mobilePhone",
  "birthDate",
  "gender",
  "maritalStatus",
  "householdId",
  "role",
  "street",
  "city",
  "state",
  "zip",
  "joinDate",
  "notes",
] as const;

/** CSV export — omit password (never export credentials). */
export const PEOPLE_EXPORT_COLUMNS = PEOPLE_IMPORT_COLUMNS.filter((c) => c !== "password");

export function downloadPeopleBulkImportTemplate(): void {
  const headers = [...PEOPLE_IMPORT_COLUMNS];
  const example = [
    "Jane",
    "Doe",
    "jane.doe@example.com",
    "ChooseAStrongPassword1",
    "555-0100",
    "",
    "1990-05-15",
    "female",
    "married",
    "",
    "head",
    "123 Main St",
    "Springfield",
    "IL",
    "62701",
    "2024-01-01",
    "",
  ];
  const ws = XLSX.utils.aoa_to_sheet([headers, example]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "People");
  XLSX.writeFile(wb, "people-bulk-import-template.xlsx");
}
