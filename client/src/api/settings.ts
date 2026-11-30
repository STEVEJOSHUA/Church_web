import apiClient from "./client";
import { API_ENDPOINTS } from "@/utils/constants";

export interface Settings {
  id: string;
  churchName: string;
  contactEmail: string;
  phone: string;
  address: string;
  serviceTimes: Array<{
    name: string;
    day: string;
    startTime: string;
    endTime: string;
  }>;
  updatedAt?: string;
}

export const settingsAPI = {
  get: async (): Promise<{ success: boolean; data: Settings; message: string }> => {
    return apiClient.get(API_ENDPOINTS.SETTINGS);
  },

  getPublic: async (): Promise<{ success: boolean; data: Pick<Settings, "churchName" | "serviceTimes" | "contactEmail" | "phone" | "address">; message: string }> => {
    return apiClient.get(`${API_ENDPOINTS.SETTINGS}/public`);
  },

  update: async (settings: Partial<Settings>): Promise<{ success: boolean; data: Settings; message: string }> => {
    return apiClient.put(API_ENDPOINTS.SETTINGS, settings);
  },
};
