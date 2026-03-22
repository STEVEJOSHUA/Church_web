export function readAdminFromAccessToken(token: string): boolean | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const pad = base64.length % 4;
    const padded = base64 + (pad ? "=".repeat(4 - pad) : "");
    const json = JSON.parse(atob(padded)) as { admin?: boolean };
    if (typeof json.admin === "boolean") return json.admin;
    return null;
  } catch {
    return null;
  }
}
