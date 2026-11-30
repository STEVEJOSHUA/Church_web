import apiClient from "./client";
import { API_ENDPOINTS } from "@/utils/constants";

export interface LoginResponse {
  success: boolean;
  data: {
    access_token: string;
    refresh_token: string;
    token_type: string;
    admin: boolean;
    volunteer?: boolean;
    permissions?: string[];
    user_id: string;
    person_id?: string | null;
  };
  message: string;
}

export const authAPI = {
  adminLogin: async (mobile: string, password: string): Promise<LoginResponse> => {
    return apiClient.post(API_ENDPOINTS.AUTH.ADMIN_LOGIN, { mobile, password });
  },

  userLogin: async (mobile: string, password: string): Promise<LoginResponse> => {
    return apiClient.post(API_ENDPOINTS.AUTH.USER_LOGIN, { mobile, password });
  },

  volunteerLogin: async (mobile: string, password: string): Promise<LoginResponse> => {
    return apiClient.post(API_ENDPOINTS.AUTH.VOLUNTEER_LOGIN, { mobile, password });
  },

  changePassword: async (currentPassword: string, newPassword: string): Promise<void> => {
    const res: LoginResponse = await apiClient.post("/auth/change-password", { currentPassword, newPassword });
    localStorage.setItem("access_token", res.data.access_token);
    localStorage.setItem("refresh_token", res.data.refresh_token);
  },

  refreshToken: async (refreshToken: string): Promise<LoginResponse> => {
    return apiClient.post(API_ENDPOINTS.AUTH.REFRESH, {
      refreshToken: refreshToken,
    });
  },

  logout: async (): Promise<void> => {
    try {
      await apiClient.post(API_ENDPOINTS.AUTH.LOGOUT);
    } finally {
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
  },
};
