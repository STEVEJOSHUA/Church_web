const rawBase = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api";

export const API_BASE_URL = rawBase;

export const API_ORIGIN = rawBase.replace(/\/?api\/?$/, "").replace(/\/$/, "") || "http://localhost:8000";

export const API_ENDPOINTS = {
  AUTH: {
    ADMIN_LOGIN: "/auth/admin/login",
    USER_LOGIN: "/auth/user/login",
    REFRESH: "/auth/refresh",
    LOGOUT: "/auth/logout",
  },
  USERS: "/users",
  UPLOADS: "/uploads",
  PEOPLE: "/people",
  HOUSEHOLDS: "/households",
  GROUPS: "/groups",
  EVENTS: "/events",
  ATTENDANCE: "/attendance",
  TASKS: "/tasks",
  ANNOUNCEMENTS: "/announcements",
  BLESSINGS: "/blessings",
  DASHBOARD: {
    ADMIN: "/dashboard/admin",
    USER: "/dashboard/user",
  },
  SETTINGS: "/settings",
};
