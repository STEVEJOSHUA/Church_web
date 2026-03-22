import apiClient from "./client";
import { API_ENDPOINTS } from "@/utils/constants";

export interface LoginResponse {
  success: boolean;
  data: {
    access_token: string;
    refresh_token: string;
    token_type: string;
    admin: boolean;
    user_id: string;
    person_id?: string | null;
  };
  message: string;
}

export const authAPI = {
  adminLogin: async (email: string, password: string): Promise<LoginResponse> => {
    return apiClient.post(API_ENDPOINTS.AUTH.ADMIN_LOGIN, { email, password });
  },

  userLogin: async (email: string, password: string): Promise<LoginResponse> => {
    return apiClient.post(API_ENDPOINTS.AUTH.USER_LOGIN, { email, password });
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
      localStorage.removeItem("user_role");
    }
  },
};
