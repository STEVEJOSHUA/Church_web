import apiClient from "./client";
import { API_ENDPOINTS } from "@/utils/constants";

export interface Settings {
  id: string;
  churchName: string;
  contactEmail: string;
  phone: string;
  website: string;
  address: string;
  serviceTimes: Array<{
    name: string;
    day: string;
    startTime: string;
    endTime: string;
  }>;
  notificationSettings: {
    newBlessingRequests: boolean;
    eventRSVPs: boolean;
    taskAssignments: boolean;
    weeklySummary: boolean;
  };
  pushNotificationSettings?: {
    desktopEnabled: boolean;
    soundEnabled: boolean;
  };
  updatedAt?: string;
}

export const settingsAPI = {
  get: async (): Promise<{ success: boolean; data: Settings; message: string }> => {
    return apiClient.get(API_ENDPOINTS.SETTINGS);
  },

  update: async (settings: Partial<Settings>): Promise<{ success: boolean; data: Settings; message: string }> => {
    return apiClient.put(API_ENDPOINTS.SETTINGS, settings);
  },
};

