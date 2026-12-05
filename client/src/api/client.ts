import axios, { AxiosInstance, InternalAxiosRequestConfig, AxiosResponse } from "axios";
import { toast } from "sonner";
import { API_BASE_URL } from "@/utils/constants";

let sessionExpiryHandled = false;

/** An API error. `portal` is set when sign-in was refused because the account belongs to another sign-in card. */
export class ApiError extends Error {
  status?: number;
  portal?: "admin" | "user" | "volunteer";

  constructor(message: string, status?: number, portal?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    if (portal === "admin" || portal === "user" || portal === "volunteer") this.portal = portal;
  }
}

function toApiError(err: unknown): ApiError {
  const e = err as { response?: { status?: number; data?: { portal?: unknown } } };
  return new ApiError(pickErrorMessage(err), e.response?.status, e.response?.data?.portal);
}

function clearAuthStorage() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
  localStorage.removeItem("user_id");
  localStorage.removeItem("person_id");
  localStorage.removeItem("user_admin");
  localStorage.removeItem("user_volunteer");
  localStorage.removeItem("user_permissions");
  localStorage.removeItem("user_portal");
  localStorage.removeItem("user_role");
}

function loginPathForSession(): string {
  const portal = localStorage.getItem("user_portal");
  if (portal === "volunteer") return "/volunteer/login";
  if (portal === "user") return "/user/login";
  if (window.location.pathname.startsWith("/volunteer")) return "/volunteer/login";
  if (window.location.pathname.startsWith("/user")) return "/user/login";
  return "/admin/login";
}

function notifySessionExpiredAndRedirect() {
  if (sessionExpiryHandled) return;
  sessionExpiryHandled = true;
  clearAuthStorage();
  const loginPath = loginPathForSession();
  if (window.location.pathname.includes("/login")) {
    return;
  }
  toast.error("Your session has ended. Please sign in again.", { duration: 4000 });
  setTimeout(() => {
    window.location.href = loginPath;
  }, 1500);
}

const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem("access_token");
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

function pickErrorMessage(err: unknown): string {
  const e = err as {
    response?: {
      status?: number;
      data?: { detail?: unknown; errors?: unknown; error?: { message?: string } };
    };
  };
  const data = e.response?.data;
  const d = data?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) {
    const first = d[0] as { msg?: string } | undefined;
    if (first?.msg) return first.msg;
  }
  const errors = data?.errors;
  if (Array.isArray(errors)) {
    const parts = errors.map((item: { loc?: unknown[]; msg?: string }) => {
      const loc = Array.isArray(item.loc) ? item.loc.filter((x) => x !== "body").join(".") : "";
      const msg = item.msg || "";
      return loc ? `${loc}: ${msg}` : msg;
    });
    const joined = parts.filter(Boolean).join("; ");
    if (joined) return joined;
  }
  const em = data?.error?.message;
  if (typeof em === "string") return em;
  if (e.response?.status && e.response.status >= 500) return "Internal server error";
  return "Request failed";
}

apiClient.interceptors.response.use(
  (response: AxiosResponse) => response.data,
  async (error) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (!originalRequest) {
      return Promise.reject(toApiError(error));
    }
    const status = error.response?.status;
    const reqUrl = originalRequest.url || "";
    const isAuthLogin = /\/auth\/(admin|user|volunteer)\/(otp|password)\//.test(reqUrl) || reqUrl.includes("/auth/refresh");

    if (status === 401 && isAuthLogin) {
      return Promise.reject(toApiError(error));
    }

    if (status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem("refresh_token");
        if (!refreshToken) {
          throw new Error("No refresh token available");
        }

        const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
          refreshToken: refreshToken,
        });

        if (!response.data?.data) {
          throw new Error("Invalid refresh response structure");
        }

        const payload = response.data.data as {
          access_token: string;
          refresh_token?: string;
          admin?: boolean;
          volunteer?: boolean;
          permissions?: string[];
          person_id?: string | null;
        };

        if (!payload.access_token) {
          throw new Error("No access token in refresh response");
        }

        localStorage.setItem("access_token", payload.access_token);
        if (payload.refresh_token) {
          localStorage.setItem("refresh_token", payload.refresh_token);
        }
        if (payload.admin !== undefined) {
          localStorage.setItem("user_admin", payload.admin ? "true" : "false");
        }
        if (payload.volunteer !== undefined) {
          localStorage.setItem("user_volunteer", payload.volunteer ? "true" : "false");
        }
        if (Array.isArray(payload.permissions)) {
          localStorage.setItem("user_permissions", JSON.stringify(payload.permissions));
        }
        if (payload.person_id) {
          localStorage.setItem("person_id", payload.person_id);
        } else {
          localStorage.removeItem("person_id");
        }

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${payload.access_token}`;
        }

        return apiClient(originalRequest);
      } catch {
        notifySessionExpiredAndRedirect();
        return Promise.reject(new Error("Session expired"));
      }
    }

    if (status === 401 && originalRequest._retry) {
      notifySessionExpiredAndRedirect();
      return Promise.reject(new Error("Session expired"));
    }

    return Promise.reject(toApiError(error));
  }
);

export default apiClient;
