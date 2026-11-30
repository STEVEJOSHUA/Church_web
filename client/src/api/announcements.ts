import apiClient from "./client";
import { API_ENDPOINTS } from "@/utils/constants";

export interface Announcement {
  id: string;
  title: string;
  message: string;
  imageUrl?: string;
  priority: "normal" | "important" | "urgent";
  createdBy: string | null;
  createdByName?: string | null;
  createdAt: string;
  expiresAt?: string;
  isActive: boolean;
}

export const announcementsAPI = {
  getAll: async (params?: {
    skip?: number;
    limit?: number;
    include_expired?: boolean;
  }): Promise<{ success: boolean; data: Announcement[]; message: string }> => {
    return apiClient.get(API_ENDPOINTS.ANNOUNCEMENTS, { params });
  },

  getById: async (id: string): Promise<{ success: boolean; data: Announcement; message: string }> => {
    return apiClient.get(`${API_ENDPOINTS.ANNOUNCEMENTS}/${id}`);
  },

  create: async (announcement: Partial<Announcement>): Promise<{ success: boolean; data: Announcement; message: string }> => {
    return apiClient.post(API_ENDPOINTS.ANNOUNCEMENTS, announcement);
  },

  update: async (id: string, announcement: Partial<Announcement>): Promise<{ success: boolean; data: Announcement; message: string }> => {
    return apiClient.put(`${API_ENDPOINTS.ANNOUNCEMENTS}/${id}`, announcement);
  },

  delete: async (id: string): Promise<{ success: boolean; data: { id: string }; message: string }> => {
    return apiClient.delete(`${API_ENDPOINTS.ANNOUNCEMENTS}/${id}`);
  },
};

