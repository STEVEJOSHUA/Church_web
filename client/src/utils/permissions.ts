export const VOLUNTEER_PERMISSION_OPTIONS = [
  "dashboard:read",
  "people:read",
  "people:write",
  "households:read",
  "households:write",
  "groups:read",
  "groups:write",
  "events:read",
  "events:write",
  "attendance:read",
  "attendance:write",
  "tasks:read",
  "tasks:write",
  "announcements:read",
  "announcements:write",
  "blessings:read",
  "blessings:write",
  "areas:read",
  "areas:write",
  "search:read",
  "uploads:write",
] as const;

export type VolunteerPermission = (typeof VOLUNTEER_PERMISSION_OPTIONS)[number];

export function hasPermission(permissions: string[] = [], permission: string) {
  if (permissions.includes("*") || permissions.includes(permission)) return true;
  const [module, action] = permission.split(":");
  if (permissions.includes(`${module}:*`)) return true;
  return action === "read" && permissions.includes(`${module}:write`);
}

export function withAttendanceDirectory(permissions: string[]) {
  const next = new Set(permissions);
  if (next.has("attendance:read") || next.has("attendance:write") || next.has("attendance:*")) {
    next.add("people:read");
    next.add("events:read");
  }
  return Array.from(next);
}

export function digitsOnly(value: string) {
  return (value || "").replace(/\D/g, "");
}

export const PERMISSION_MODULES: { module: string; label: string; view?: string; manage?: string }[] = [
  { module: "dashboard", label: "Dashboard", view: "View" },
  { module: "attendance", label: "Attendance", view: "View", manage: "Record" },
  { module: "people", label: "People directory", view: "View", manage: "Add & edit" },
  { module: "households", label: "Households", view: "View", manage: "Add & edit" },
  { module: "groups", label: "Groups & ministries", view: "View", manage: "Add & edit" },
  { module: "events", label: "Events", view: "View", manage: "Add & edit" },
  { module: "tasks", label: "Tasks", view: "View", manage: "Assign & edit" },
  { module: "announcements", label: "Announcements", view: "View", manage: "Publish" },
  { module: "blessings", label: "Prayer & blessing requests", view: "View", manage: "Reply" },
  { module: "areas", label: "Areas", view: "View", manage: "Add & edit" },
  { module: "search", label: "Search everything", view: "Use" },
  { module: "uploads", label: "Photos & documents", manage: "Upload" },
];

export function describePermissions(permissions: string[] = []) {
  return PERMISSION_MODULES.flatMap(({ module, label, view, manage }) => {
    if (manage && hasPermission(permissions, `${module}:write`)) return [`${label} (${manage.toLowerCase()})`];
    if (view && hasPermission(permissions, `${module}:read`)) return [label];
    return [];
  }).join(" · ");
}
