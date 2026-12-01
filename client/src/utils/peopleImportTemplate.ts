import * as XLSX from "xlsx";

export const PEOPLE_IMPORT_COLUMNS = [
  "firstName",
  "lastName",
  "email",
  "allowLogin",
  "phone",
  "mobilePhone",
  "birthDate",
  "weddingDate",
  "gender",
  "maritalStatus",
  "householdId",
  "role",
  "areaId",
  "street",
  "city",
  "state",
  "zip",
  "joinDate",
  "notes",
] as const;

export const PEOPLE_EXPORT_COLUMNS = PEOPLE_IMPORT_COLUMNS.filter((c) => c !== "allowLogin");

export function downloadPeopleBulkImportTemplate(): void {
  const headers = [...PEOPLE_IMPORT_COLUMNS];
  const example = [
    "Jane",
    "Doe",
    "jane.doe@example.com",
    "yes",
    "555-0100",
    "",
    "1990-05-15",
    "",
    "female",
    "single",
    "",
    "head",
    "",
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
