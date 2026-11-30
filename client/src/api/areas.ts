import apiClient from "./client";
import { API_ENDPOINTS } from "@/utils/constants";

export interface Area {
  id: string;
  name: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export const areasAPI = {
  getAll: async (params?: { activeOnly?: boolean }): Promise<{
    success: boolean;
    data: Area[];
    message: string;
  }> => {
    return apiClient.get(API_ENDPOINTS.AREAS, { params });
  },

  getById: async (id: string): Promise<{ success: boolean; data: Area; message: string }> => {
    return apiClient.get(`${API_ENDPOINTS.AREAS}/${id}`);
  },

  create: async (area: { name: string; isActive?: boolean }): Promise<{
    success: boolean;
    data: Area;
    message: string;
  }> => {
    return apiClient.post(API_ENDPOINTS.AREAS, area);
  },

  update: async (
    id: string,
    area: Partial<{ name: string; isActive: boolean }>
  ): Promise<{ success: boolean; data: Area; message: string }> => {
    return apiClient.put(`${API_ENDPOINTS.AREAS}/${id}`, area);
  },

  delete: async (id: string): Promise<{ success: boolean; data: { id: string }; message: string }> => {
    return apiClient.delete(`${API_ENDPOINTS.AREAS}/${id}`);
  },
};
