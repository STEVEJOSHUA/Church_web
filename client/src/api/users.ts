import apiClient from "./client";
import { API_ENDPOINTS } from "@/utils/constants";

export interface AppUser {
  id: string;
  mobile: string;
  email?: string | null;
  admin: boolean;
  volunteer?: boolean;
  permissions?: string[];
  firstName: string;
  lastName: string;
  displayName?: string;
  personId?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PasswordRow {
  id: string;
  firstName: string;
  lastName: string;
  displayName?: string;
  mobile: string;
  email?: string | null;
  role: "admin" | "volunteer" | "member";
  isActive: boolean;
  hasPassword: boolean;
  passwordTemporary: boolean;
  passwordUpdatedAt?: string | null;
}

export interface PasswordAccessEntry {
  id: string;
  viewerName: string;
  targetName: string;
  action: "view" | "reset" | "generate";
  at: string;
}

export interface RevealedPassword {
  userId: string;
  password: string | null;
  temporary: boolean;
}

export const passwordsAPI = {
  list: async (): Promise<{ success: boolean; data: PasswordRow[] }> => apiClient.get(`${API_ENDPOINTS.USERS}/passwords`),
  log: async (): Promise<{ success: boolean; data: PasswordAccessEntry[] }> => apiClient.get(`${API_ENDPOINTS.USERS}/passwords/log`),
  reveal: async (id: string): Promise<{ success: boolean; data: RevealedPassword }> =>
    apiClient.post(`${API_ENDPOINTS.USERS}/${id}/password/reveal`),
  reset: async (id: string): Promise<{ success: boolean; data: RevealedPassword }> =>
    apiClient.post(`${API_ENDPOINTS.USERS}/${id}/password/reset`),
  generateMissing: async (): Promise<{ success: boolean; data: { created: number }; message: string }> =>
    apiClient.post(`${API_ENDPOINTS.USERS}/passwords/generate-missing`),
};

export const usersAPI = {
  getMe: async (): Promise<{ success: boolean; data: AppUser; message: string }> => {
    return apiClient.get(`${API_ENDPOINTS.USERS}/me`);
  },

  getAll: async (): Promise<{ success: boolean; data: AppUser[]; message: string }> => {
    return apiClient.get(API_ENDPOINTS.USERS);
  },

  create: async (body: {
    mobile: string;
    email?: string;
    admin: boolean;
    volunteer?: boolean;
    permissions?: string[];
    firstName: string;
    lastName: string;
    personId?: string;
    isActive?: boolean;
  }): Promise<{ success: boolean; data: AppUser; message: string }> => {
    return apiClient.post(API_ENDPOINTS.USERS, body);
  },

  update: async (
    id: string,
    body: Partial<{
      mobile: string;
      email: string;
      admin: boolean;
      volunteer?: boolean;
      permissions?: string[];
      firstName: string;
      lastName: string;
      personId: string | null;
      isActive: boolean;
    }>
  ): Promise<{ success: boolean; data: AppUser; message: string }> => {
    return apiClient.put(`${API_ENDPOINTS.USERS}/${id}`, body);
  },
};
