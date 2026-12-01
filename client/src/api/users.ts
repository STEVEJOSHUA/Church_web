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
