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
    password_temporary?: boolean;
  };
  message: string;
}

export const authAPI = {
  requestCode: async (portal: string, identifier: string, channel?: "sms" | "email"): Promise<{ success: boolean; message: string; data?: { message: string; smsEnabled?: boolean } }> => {
    return apiClient.post(API_ENDPOINTS.AUTH.OTP_REQUEST(portal), channel ? { identifier, channel } : { identifier });
  },

  verifyCode: async (portal: string, identifier: string, code: string): Promise<LoginResponse> => {
    return apiClient.post(API_ENDPOINTS.AUTH.OTP_VERIFY(portal), { identifier, code });
  },

  passwordLogin: async (portal: string, identifier: string, password: string): Promise<LoginResponse> => {
    return apiClient.post(API_ENDPOINTS.AUTH.PASSWORD_LOGIN(portal), { identifier, password });
  },

  changePassword: async (newPassword: string): Promise<{ success: boolean; message: string }> => {
    return apiClient.post(API_ENDPOINTS.AUTH.PASSWORD_CHANGE, { newPassword });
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
