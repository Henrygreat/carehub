export type ClientImportField =
  | "clientReference"
  | "fullName"
  | "firstName"
  | "lastName"
  | "preferredName"
  | "dateOfBirth"
  | "email"
  | "phone"
  | "addressLine1"
  | "addressLine2"
  | "city"
  | "postcode"
  | "allergies"
  | "dnacprStatus"
  | "keySafeHint"
  | "careNotes"
  | "status"
  | "emergencyContactName"
  | "emergencyContactRelationship"
  | "emergencyContactPhone"
  | "emergencyContactEmail";

export interface ClientImportFieldMeta {
  key: ClientImportField;
  label: string;
  group: "identity" | "contact" | "clinical" | "emergency";
  required?: boolean;
}

export const CLIENT_IMPORT_FIELDS: ClientImportFieldMeta[] = [
  { key: "clientReference", label: "Client Reference (auto if blank)", group: "identity" },
  { key: "fullName", label: "Full Name (auto-splits First/Last)", group: "identity" },
  { key: "firstName", label: "First Name", group: "identity", required: true },
  { key: "lastName", label: "Last Name / Surname", group: "identity", required: true },
  { key: "preferredName", label: "Preferred Name", group: "identity" },
  { key: "dateOfBirth", label: "Date of Birth (DD/MM/YYYY or YYYY-MM-DD)", group: "identity" },
  { key: "status", label: "Status (ACTIVE / INACTIVE)", group: "identity" },
  { key: "phone", label: "Phone / Mobile", group: "contact" },
  { key: "email", label: "Email", group: "contact" },
  { key: "addressLine1", label: "Address Line 1", group: "contact" },
  { key: "addressLine2", label: "Address Line 2", group: "contact" },
  { key: "city", label: "Town / City", group: "contact" },
  { key: "postcode", label: "Postcode", group: "contact" },
  { key: "allergies", label: "Allergies (separated by ; or |)", group: "clinical" },
  { key: "dnacprStatus", label: "DNACPR Status", group: "clinical" },
  { key: "keySafeHint", label: "Key Safe Location / Hint", group: "clinical" },
  { key: "careNotes", label: "Care Notes", group: "clinical" },
  { key: "emergencyContactName", label: "Next of Kin / Emergency Name", group: "emergency" },
  { key: "emergencyContactRelationship", label: "Emergency Relationship", group: "emergency" },
  { key: "emergencyContactPhone", label: "Emergency Phone", group: "emergency" },
  { key: "emergencyContactEmail", label: "Emergency Email", group: "emergency" },
];

export const CLIENT_IMPORT_TEMPLATE_HEADERS = [
  "Client Reference",
  "First Name",
  "Last Name",
  "Preferred Name",
  "Date of Birth",
  "Phone",
  "Email",
  "Address Line 1",
  "Address Line 2",
  "City",
  "Postcode",
  "Allergies",
  "DNACPR Status",
  "Key Safe Hint",
  "Care Notes",
  "Status",
  "Emergency Contact Name",
  "Emergency Contact Relationship",
  "Emergency Contact Phone",
  "Emergency Contact Email",
];

export const CLIENT_IMPORT_TEMPLATE_CSV = [
  CLIENT_IMPORT_TEMPLATE_HEADERS.join(","),
  [
    "CL-1001",
    "Margaret",
    "Evans",
    "Maggie",
    "14/05/1942",
    "07700 900111",
    "margaret.evans@example.co.uk",
    "12 Oakwood Avenue",
    "Headingley",
    "Leeds",
    "LS6 3AA",
    "Penicillin; Latex",
    "In Place",
    "By rear porch door",
    "Prefers morning tea before personal care.",
    "ACTIVE",
    "David Evans",
    "Son",
    "07700 900222",
    "david.evans@example.co.uk",
  ]
    .map(escapeCsvCell)
    .join(","),
  [
    "CL-1002",
    "Arthur",
    "Reid",
    "",
    "1938-11-22",
    "0113 496 0321",
    "",
    "48 Meadow Lane",
    "",
    "Leeds",
    "LS8 1BB",
    "",
    "Not in Place",
    "Left of front gate",
    "Requires double-up hoist transfer for morning and evening calls.",
    "ACTIVE",
    "Susan Reid",
    "Daughter",
    "07700 900333",
    "",
  ]
    .map(escapeCsvCell)
    .join(","),
].join("\r\n");

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

/**
 * Auto-detects comma, semicolon, or tab delimiter from the header line.
 */
function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  let commas = 0;
  let semicolons = 0;
  let tabs = 0;
  let inQuotes = false;

  for (let i = 0; i < firstLine.length; i += 1) {
    const ch = firstLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ",") commas += 1;
      else if (ch === ";") semicolons += 1;
      else if (ch === "\t") tabs += 1;
    }
  }

  if (tabs >= commas && tabs >= semicolons && tabs > 0) return "\t";
  if (semicolons > commas && semicolons > 0) return ";";
  return ",";
}

/**
 * RFC-4180 compliant CSV/TSV parser supporting UTF-8 BOM, quoted values, and embedded newlines.
 */
export function parseTabularText(rawText: string): { headers: string[]; rows: string[][] } {
  const clean = rawText.replace(/^\uFEFF/, "").trim();
  if (!clean) return { headers: [], rows: [] };

  const delimiter = detectDelimiter(clean);
  const parsed: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) parsed.push(row);
      row = [];
      cell = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) parsed.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) parsed.push(row);

  if (parsed.length === 0) return { headers: [], rows: [] };

  const headers = parsed[0];
  const rows = parsed.slice(1);
  return { headers, rows };
}

const HEADER_ALIASES: Record<ClientImportField, string[]> = {
  clientReference: [
    "clientreference",
    "clientref",
    "reference",
    "ref",
    "clientid",
    "customerid",
    "customerref",
    "nhsnumber",
    "id",
  ],
  fullName: ["fullname", "name", "clientname", "customername", "serviceuser", "client", "customer"],
  firstName: ["firstname", "forename", "givenname", "first"],
  lastName: ["lastname", "surname", "familyname", "last"],
  preferredName: ["preferredname", "knownas", "nickname"],
  dateOfBirth: ["dateofbirth", "dob", "birthdate", "birthday"],
  email: ["email", "emailaddress", "clientemail", "customeremail"],
  phone: ["phone", "telephone", "tel", "mobile", "phonenumber", "contactnumber", "contacttel"],
  addressLine1: ["addressline1", "address1", "address", "street", "streetaddress", "line1"],
  addressLine2: ["addressline2", "address2", "line2", "locality", "suburb"],
  city: ["city", "town", "towncity", "county"],
  postcode: ["postcode", "postalcode", "zip", "zipcode"],
  allergies: ["allergies", "allergy", "knownallergies"],
  dnacprStatus: ["dnacpr", "dnacprstatus", "dnr", "resuscitationstatus"],
  keySafeHint: ["keysafe", "keysafehint", "keysafelocation", "accessnotes", "entryinstructions"],
  careNotes: ["carenotes", "notes", "summary", "carepreferences", "comments"],
  status: ["status", "clientstatus", "accountstatus"],
  emergencyContactName: [
    "emergencycontactname",
    "emergencyname",
    "nextofkin",
    "nextofkinname",
    "nok",
    "nokname",
  ],
  emergencyContactRelationship: [
    "emergencycontactrelationship",
    "emergencyrelationship",
    "nextofkinrelationship",
    "nokrelationship",
    "relationship",
  ],
  emergencyContactPhone: [
    "emergencycontactphone",
    "emergencyphone",
    "nextofkinphone",
    "nokphone",
    "noktel",
    "nokmobile",
  ],
  emergencyContactEmail: [
    "emergencycontactemail",
    "emergencyemail",
    "nextofkinemail",
    "nokemail",
  ],
};

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Automatically maps uploaded column indices to EnCare ClientImportField keys.
 */
export function autoMapHeaders(headers: string[]): Record<number, ClientImportField | ""> {
  const mapping: Record<number, ClientImportField | ""> = {};
  const used = new Set<ClientImportField>();

  headers.forEach((header, index) => {
    const norm = normalizeHeader(header);
    let matched: ClientImportField | "" = "";

    for (const [field, aliases] of Object.entries(HEADER_ALIASES) as [
      ClientImportField,
      string[],
    ][]) {
      if (used.has(field)) continue;
      if (aliases.includes(norm)) {
        matched = field;
        used.add(field);
        break;
      }
    }

    mapping[index] = matched;
  });

  return mapping;
}

/**
 * Parses UK DD/MM/YYYY, DD-MM-YYYY, or ISO YYYY-MM-DD dates into YYYY-MM-DD string.
 * Returns null if empty, or undefined if invalid.
 */
export function normalizeImportDate(raw: string | null | undefined): string | null | undefined {
  const value = raw?.trim();
  if (!value) return null;

  // ISO YYYY-MM-DD (or YYYY/MM/DD)
  const isoMatch = value.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (isValidCalendarDate(year, month, day)) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
    return undefined;
  }

  // UK DD/MM/YYYY (or DD-MM-YYYY or DD.MM.YYYY)
  const ukMatch = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (ukMatch) {
    const day = Number(ukMatch[1]);
    const month = Number(ukMatch[2]);
    const year = Number(ukMatch[3]);
    if (isValidCalendarDate(year, month, day)) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
    return undefined;
  }

  return undefined;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

export interface NormalizedImportClientRow {
  rowNumber: number;
  clientReference?: string;
  firstName: string;
  lastName: string;
  preferredName?: string | null;
  dateOfBirth?: string | null;
  email?: string | null;
  phone?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  postcode?: string | null;
  allergies?: string[];
  dnacprStatus?: string | null;
  keySafeHint?: string | null;
  careNotes?: string | null;
  status?: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  emergencyContact?: {
    name: string;
    relationship: string;
    phone: string;
    email?: string | null;
  } | null;
}

export interface PreviewValidationRow {
  rowNumber: number;
  data: NormalizedImportClientRow | null;
  errors: string[];
  displayName: string;
  clientReference: string;
  postcode: string;
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function buildMappedClientRows(
  rows: string[][],
  mapping: Record<number, ClientImportField | "">,
): PreviewValidationRow[] {
  return rows.map((cells, idx) => {
    const rowNumber = idx + 2; // 1-indexed + header row
    const record: Partial<Record<ClientImportField, string>> = {};

    Object.entries(mapping).forEach(([colIdxStr, field]) => {
      if (!field) return;
      const colIdx = Number(colIdxStr);
      const val = cells[colIdx]?.trim();
      if (val) record[field] = val;
    });

    let firstName = record.firstName?.trim() ?? "";
    let lastName = record.lastName?.trim() ?? "";

    if ((!firstName || !lastName) && record.fullName) {
      const parts = record.fullName.trim().split(/\s+/);
      if (!firstName) firstName = parts[0] ?? "";
      if (!lastName) lastName = parts.slice(1).join(" ") || "-";
    }

    const errors: string[] = [];
    if (!firstName) errors.push("Missing First Name");
    if (!lastName) errors.push("Missing Last Name");
    if (firstName.length > 80) errors.push("First Name exceeds 80 chars");
    if (lastName.length > 80) errors.push("Last Name exceeds 80 chars");

    const clientReference = record.clientReference?.trim() ?? "";
    if (clientReference.length > 32) {
      errors.push("Client Reference exceeds 32 chars");
    }

    const dobNormalized = normalizeImportDate(record.dateOfBirth);
    if (dobNormalized === undefined) {
      errors.push(`Invalid Date of Birth "${record.dateOfBirth}" (use DD/MM/YYYY or YYYY-MM-DD)`);
    }

    const email = record.email?.trim().toLowerCase() || null;
    if (email && !SIMPLE_EMAIL_RE.test(email)) {
      errors.push(`Invalid email "${record.email}"`);
    }

    const rawStatus = record.status?.trim().toUpperCase();
    let status: "ACTIVE" | "INACTIVE" | "ARCHIVED" = "ACTIVE";
    if (rawStatus) {
      if (rawStatus === "ACTIVE" || rawStatus === "INACTIVE" || rawStatus === "ARCHIVED") {
        status = rawStatus;
      } else {
        errors.push(`Invalid status "${record.status}" (use ACTIVE, INACTIVE, or ARCHIVED)`);
      }
    }

    const allergies = record.allergies
      ? record.allergies
          .split(/[;|]+/)
          .map((item) => item.trim())
          .filter(Boolean)
          .slice(0, 20)
      : [];

    let emergencyContact: NormalizedImportClientRow["emergencyContact"] = null;
    const ecName = record.emergencyContactName?.trim();
    const ecPhone = record.emergencyContactPhone?.trim();
    const ecEmail = record.emergencyContactEmail?.trim().toLowerCase() || null;
    if (ecName || ecPhone) {
      if (!ecName || !ecPhone) {
        errors.push("Emergency contact needs both Name and Phone");
      } else if (ecEmail && !SIMPLE_EMAIL_RE.test(ecEmail)) {
        errors.push(`Invalid emergency contact email "${record.emergencyContactEmail}"`);
      } else {
        emergencyContact = {
          name: ecName.slice(0, 120),
          relationship: (record.emergencyContactRelationship?.trim() || "Next of Kin").slice(0, 60),
          phone: ecPhone.slice(0, 32),
          email: ecEmail,
        };
      }
    }

    const displayName = [firstName, lastName].filter(Boolean).join(" ") || `Row ${rowNumber}`;

    if (errors.length > 0) {
      return {
        rowNumber,
        data: null,
        errors,
        displayName,
        clientReference: clientReference || "(auto)",
        postcode: record.postcode?.trim().toUpperCase() ?? "",
      };
    }

    return {
      rowNumber,
      errors: [],
      displayName,
      clientReference: clientReference || "(auto)",
      postcode: record.postcode?.trim().toUpperCase() ?? "",
      data: {
        rowNumber,
        clientReference: clientReference || undefined,
        firstName,
        lastName,
        preferredName: record.preferredName?.trim().slice(0, 80) || null,
        dateOfBirth: dobNormalized ?? null,
        email,
        phone: record.phone?.trim().slice(0, 32) || null,
        addressLine1: record.addressLine1?.trim().slice(0, 200) || null,
        addressLine2: record.addressLine2?.trim().slice(0, 200) || null,
        city: record.city?.trim().slice(0, 100) || null,
        postcode: record.postcode?.trim().toUpperCase().slice(0, 20) || null,
        allergies,
        dnacprStatus: record.dnacprStatus?.trim().slice(0, 80) || null,
        keySafeHint: record.keySafeHint?.trim().slice(0, 200) || null,
        careNotes: record.careNotes?.trim().slice(0, 5000) || null,
        status,
        emergencyContact,
      },
    };
  });
}
