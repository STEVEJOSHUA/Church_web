const rawBase = import.meta.env.VITE_API_BASE_URL || "http://localhost:8050/api";

export const API_BASE_URL = rawBase;

const strippedOrigin = rawBase.replace(/\/?api\/?$/, "").replace(/\/$/, "");

export const API_ORIGIN = strippedOrigin || (typeof window !== "undefined" ? window.location.origin : "");

export const API_ENDPOINTS = {
  AUTH: {
    OTP_REQUEST: (portal: string) => `/auth/${portal}/otp/request`,
    OTP_VERIFY: (portal: string) => `/auth/${portal}/otp/verify`,
    PASSWORD_LOGIN: (portal: string) => `/auth/${portal}/password/login`,
    PASSWORD_CHANGE: "/auth/password/change",
    REFRESH: "/auth/refresh",
    LOGOUT: "/auth/logout",
  },
  USERS: "/users",
  UPLOADS: "/uploads",
  PEOPLE: "/people",
  AREAS: "/areas",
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
  SEARCH: "/search",
};
