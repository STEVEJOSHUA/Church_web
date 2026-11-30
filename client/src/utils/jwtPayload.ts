function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const pad = base64.length % 4;
    const padded = base64 + (pad ? "=".repeat(4 - pad) : "");
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function readAdminFromAccessToken(token: string): boolean | null {
  const json = decodeJwtPayload(token);
  if (!json || typeof json.admin !== "boolean") return null;
  return json.admin;
}

export function readVolunteerFromAccessToken(token: string): boolean | null {
  const json = decodeJwtPayload(token);
  if (!json || typeof json.volunteer !== "boolean") return null;
  return json.volunteer;
}

export function readPermissionsFromAccessToken(token: string): string[] | null {
  const json = decodeJwtPayload(token);
  if (!json || !Array.isArray(json.permissions)) return null;
  return json.permissions.filter((item): item is string => typeof item === "string");
}
