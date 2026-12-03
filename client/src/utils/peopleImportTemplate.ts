import * as XLSX from "xlsx";

/** Columns of the bulk import sheet. The server also accepts common variants ("First Name", "DOB", "Pincode"…). */
export const PEOPLE_IMPORT_COLUMNS = [
  "memberId",
  "firstName",
  "middleName",
  "lastName",
  "nickName",
  "gender",
  "birthDate",
  "maritalStatus",
  "weddingDate",
  "family",
  "role",
  "parentFamily",
  "mobilePhone",
  "phone",
  "email",
  "allowLogin",
  "area",
  "groups",
  "street",
  "city",
  "state",
  "zip",
  "joinDate",
  "notes",
] as const;

export const PEOPLE_EXPORT_COLUMNS = [
  "memberId",
  "firstName",
  "lastName",
  "email",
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

type Example = Partial<Record<(typeof PEOPLE_IMPORT_COLUMNS)[number], string>>;

const EXAMPLES: Example[] = [
  { firstName: "Joseph", lastName: "Daniel", gender: "male", birthDate: "1960-03-12", maritalStatus: "married", weddingDate: "1985-05-20", family: "F01", role: "head", mobilePhone: "9800000001", allowLogin: "yes", area: "North Zone", groups: "Choir; Elders", street: "4, Church Road", city: "Chennai", state: "Tamil Nadu", zip: "600001", joinDate: "2010-01-01" },
  { firstName: "Mary", lastName: "Daniel", gender: "female", birthDate: "1964-07-01", maritalStatus: "married", weddingDate: "1985-05-20", family: "F01", role: "spouse" },
  { firstName: "Ruth", lastName: "Daniel", gender: "female", birthDate: "2012-01-09", maritalStatus: "single", family: "F01", role: "child" },
  { firstName: "Steve", lastName: "Daniel", gender: "male", birthDate: "1990-02-02", maritalStatus: "married", weddingDate: "2018-11-11", family: "F02", role: "head", parentFamily: "F01", mobilePhone: "9800000002", street: "9 Lake View", city: "Chennai", state: "Tamil Nadu", zip: "600002" },
  { firstName: "Anu", lastName: "Daniel", gender: "female", birthDate: "1992-06-06", maritalStatus: "married", weddingDate: "2018-11-11", family: "F02", role: "spouse" },
  { firstName: "Sam", lastName: "Peter", gender: "male", birthDate: "1999-04-04", maritalStatus: "single" },
];

const HOW_TO: string[][] = [
  ["Column", "What to put", "Required?"],
  ["memberId", "Leave EMPTY for new people: the portal gives each new person a member ID. To update people already in the portal, use Download for updating on the Member IDs page: that file has their IDs filled in. Never type or change an ID by hand", "No"],
  ["firstName", "First name as it should appear in the directory", "Yes"],
  ["lastName", "Last name or initial. If not known yet it can be left empty and filled in later", "No"],
  ["gender", "male or female", "Yes"],
  ["birthDate", "A date, e.g. 1990-05-15 or 15-05-1990 (day first). If not known yet it can be left empty and filled in later", "No"],
  ["maritalStatus", "single, married, widowed or divorced (children under 18 can be left blank)", "Yes"],
  ["weddingDate", "For married people. If not known yet it can be left empty and filled in later", "No"],
  ["family", "Any short label you choose, e.g. F01. Everyone who lives together gets the same label and becomes one household", "No"],
  ["role", "head, spouse, child, parent or relative. Each family needs exactly one head. If the roles are not known yet, the people are still added and the family is set up when you import again with roles", "In a family"],
  ["parentFamily", "For a married son or daughter with their own family: the family label of the home they grew up in (or the household's name in the portal). Links the two families", "No"],
  ["mobilePhone, phone, email", "Contact details. Each email can only be used once", "No"],
  ["allowLogin", "yes to create a portal login (needs a 10-digit mobile)", "No"],
  ["area", "Area name exactly as in Settings → Areas", "No"],
  ["groups", "Group names separated by ;", "No"],
  ["street, city, state, zip", "Address. Family members left blank get the head's address", "No"],
  ["joinDate", "Date they joined the church. Blank = today", "No"],
  ["", "", ""],
  ["Tips", "Delete the example rows before importing. You will see a check of every row before anything is saved. People already in the portal (same member ID, or same name and birth date) are never added twice: only their empty details are filled in, so you can fix things and import the same file again.", ""],
];

export function downloadPeopleBulkImportTemplate(): void {
  const headers = [...PEOPLE_IMPORT_COLUMNS];
  const rows = EXAMPLES.map((ex) => headers.map((h) => ex[h] ?? ""));
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  ws["!cols"] = headers.map((h) => ({ wch: Math.max(12, h.length + 2) }));
  const help = XLSX.utils.aoa_to_sheet(HOW_TO);
  help["!cols"] = [{ wch: 26 }, { wch: 110 }, { wch: 12 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "People");
  XLSX.utils.book_append_sheet(wb, help, "How to fill");
  XLSX.writeFile(wb, "people-bulk-import-template.xlsx");
}

export type ImportRow = Record<string, string | number> & { _row: number };

function saveSheet(header: string[], rows: (string | number)[][], sheetName: string, fileName: string, widths?: number[]) {
  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  ws["!cols"] = header.map((h, i) => ({ wch: widths?.[i] ?? Math.max(12, h.length + 2) }));
  // Keep IDs, dates and phone numbers as text so Excel does not reformat them.
  const range = XLSX.utils.decode_range(ws["!ref"] || "A1");
  for (let r = 1; r <= range.e.r; r++) {
    for (let c = 0; c <= range.e.c; c++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      if (cell) {
        cell.t = "s";
        cell.v = String(cell.v);
        cell.z = "@";
      }
    }
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, fileName);
}

const todayText = () => new Date().toISOString().slice(0, 10);

/** The list of who got which member ID, saved after a bulk import. */
export function downloadImportResult(
  rows: { row: number; memberId?: string | null; name: string; status: string; family: string | null }[],
  sourceName?: string,
): void {
  const header = ["Sheet row", "Member ID", "Name", "Family", "Result"];
  const body = [...rows]
    .sort((a, b) => a.row - b.row)
    .map((r) => [r.row, r.memberId || "", r.name, r.family || "", r.status === "imported" ? "Added" : "Updated"]);
  const base = (sourceName || "import").replace(/\.[^.]+$/, "");
  saveSheet(header, body, "Member IDs", `${base}-member-ids-${todayText()}.xlsx`, [10, 12, 30, 14, 10]);
}

export interface UpdateSheetPerson {
  memberId?: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  nickName?: string;
  gender: string;
  birthDate: string | null;
  maritalStatus: string;
  weddingDate?: string;
  householdId?: string;
  originHouseholdId?: string;
  familyLabel?: string;
  parentFamilyLabel?: string;
  role: string;
  mobilePhone?: string;
  phone?: string;
  email?: string;
  areaId?: string;
  groups: string[];
  address?: { street?: string; city?: string; state?: string; zip?: string };
  joinDate?: string;
  notes?: string;
  missingDetails?: string[];
}

export const MISSING_DETAIL_TEXT: Record<string, string> = {
  lastName: "last name",
  birthDate: "birth date",
  weddingDate: "wedding date",
  family: "family role",
};

/** A unique, readable family label for each household (its name, numbered when two share a name). */
export function householdLabels(households: { id: string; name: string }[]): Map<string, string> {
  const counts = new Map<string, number>();
  households.forEach((h) => counts.set(h.name, (counts.get(h.name) || 0) + 1));
  const seen = new Map<string, number>();
  const labels = new Map<string, string>();
  [...households]
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
    .forEach((h) => {
      const n = (seen.get(h.name) || 0) + 1;
      seen.set(h.name, n);
      labels.set(h.id, (counts.get(h.name) || 0) > 1 ? `${h.name} (${n})` : h.name);
    });
  return labels;
}

export const memberNumber = (memberId?: string) => (memberId ? Number(memberId.slice(1)) || 0 : Number.MAX_SAFE_INTEGER);

/**
 * Everyone in the import layout with their member ID filled in. Fill the empty cells (for example
 * roles or birth dates) and import the file again: only empty details are filled in, nobody is added twice.
 */
export function downloadPeopleUpdateSheet(
  people: UpdateSheetPerson[],
  households: { id: string; name: string }[],
  areas: { id: string; name: string }[],
  groups: { id: string; name: string }[],
): void {
  const familyLabel = householdLabels(households);
  const areaName = new Map(areas.map((a) => [a.id, a.name]));
  const groupName = new Map(groups.map((g) => [g.id, g.name]));
  const date = (v?: string | null) => (v ? String(v).slice(0, 10) : "");
  const header = [...PEOPLE_IMPORT_COLUMNS, "Missing details"];
  const sorted = [...people].sort((a, b) => memberNumber(a.memberId) - memberNumber(b.memberId));
  const body = sorted.map((p) => {
    const inFamily = !!p.householdId;
    const values: Record<string, string> = {
      memberId: p.memberId || "",
      firstName: p.firstName,
      middleName: p.middleName || "",
      lastName: p.lastName || "",
      nickName: p.nickName || "",
      gender: p.gender || "",
      birthDate: date(p.birthDate),
      maritalStatus: p.maritalStatus || "",
      weddingDate: date(p.weddingDate),
      family: inFamily ? familyLabel.get(p.householdId as string) || "" : p.familyLabel || "",
      role: inFamily ? p.role : "",
      parentFamily: p.originHouseholdId ? familyLabel.get(p.originHouseholdId) || "" : p.parentFamilyLabel || "",
      mobilePhone: p.mobilePhone || "",
      phone: p.phone || "",
      email: p.email || "",
      allowLogin: "",
      area: p.areaId ? areaName.get(p.areaId) || "" : "",
      groups: (p.groups || [])
        .map((g) => groupName.get(g) || "")
        .filter(Boolean)
        .join("; "),
      street: p.address?.street || "",
      city: p.address?.city || "",
      state: p.address?.state || "",
      zip: p.address?.zip || "",
      joinDate: date(p.joinDate),
      notes: p.notes || "",
    };
    const missing = (p.missingDetails || []).map((m) => MISSING_DETAIL_TEXT[m] || m).join(", ");
    return [...PEOPLE_IMPORT_COLUMNS.map((c) => values[c] ?? ""), missing];
  });
  saveSheet(header, body, "People", `members-for-updating-${todayText()}.xlsx`);
}

const pad = (n: number) => String(n).padStart(2, "0");

function cellText(cell: XLSX.CellObject | undefined): string {
  if (!cell || cell.v === undefined || cell.v === null) return "";
  if (cell.t === "d" && cell.v instanceof Date) {
    const d = cell.v;
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  if (cell.t === "n" && typeof cell.v === "number") {
    if (cell.z && XLSX.SSF.is_date(cell.z)) {
      const p = XLSX.SSF.parse_date_code(cell.v);
      if (p) return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
    }
    return String(cell.v);
  }
  return String(cell.v).trim();
}

/** Reads the first sheet of an .xlsx/.xls/.csv file into rows keyed by header, with the sheet row number. */
export async function readPeopleSheet(file: File): Promise<ImportRow[]> {
  const isCsv = /\.csv$/i.test(file.name);
  const wb = isCsv
    ? XLSX.read(await file.text(), { type: "string", raw: true })
    : XLSX.read(await file.arrayBuffer(), { type: "array", cellNF: true });
  // Use the first sheet whose header row has a first-name column (a workbook may open on an instructions sheet).
  const hasFirstName = (name: string) => {
    const sheet = wb.Sheets[name];
    if (!sheet?.["!ref"]) return false;
    const r = XLSX.utils.decode_range(sheet["!ref"]);
    for (let c = r.s.c; c <= r.e.c; c++) {
      const key = cellText(sheet[XLSX.utils.encode_cell({ r: r.s.r, c })]).toLowerCase().replace(/[^a-z]/g, "");
      if (key === "firstname" || key === "first" || key === "givenname") return true;
    }
    return false;
  };
  const ws = wb.Sheets[wb.SheetNames.find(hasFirstName) ?? wb.SheetNames[0]];
  if (!ws || !ws["!ref"]) return [];
  const range = XLSX.utils.decode_range(ws["!ref"]);
  const headers: string[] = [];
  for (let c = range.s.c; c <= range.e.c; c++) {
    headers.push(cellText(ws[XLSX.utils.encode_cell({ r: range.s.r, c })]));
  }
  const rows: ImportRow[] = [];
  for (let r = range.s.r + 1; r <= range.e.r; r++) {
    const row: ImportRow = { _row: r + 1 };
    let filled = false;
    headers.forEach((h, i) => {
      if (!h) return;
      const v = cellText(ws[XLSX.utils.encode_cell({ r, c: range.s.c + i })]);
      if (v) {
        row[h] = v;
        filled = true;
      }
    });
    if (filled) rows.push(row);
  }
  return rows;
}
