import apiClient from "./client";
import { API_ENDPOINTS } from "@/utils/constants";

export interface BlessingRequest {
  id: string;
  personId: string;
  requestMessage: string;
  requestImageUrl?: string;
  status: "pending" | "replied" | "completed";
  adminReply?: string;
  adminReplyImageUrl?: string;
  repliedBy?: string | null;
  repliedByName?: string | null;
  repliedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export const blessingsAPI = {
  getAll: async (params?: {
    skip?: number;
    limit?: number;
    status?: string;
  }): Promise<{ success: boolean; data: BlessingRequest[]; message: string }> => {
    return apiClient.get(API_ENDPOINTS.BLESSINGS, { params });
  },

  getById: async (id: string): Promise<{ success: boolean; data: BlessingRequest; message: string }> => {
    return apiClient.get(`${API_ENDPOINTS.BLESSINGS}/${id}`);
  },

  create: async (blessing: Partial<BlessingRequest>): Promise<{ success: boolean; data: BlessingRequest; message: string }> => {
    return apiClient.post(API_ENDPOINTS.BLESSINGS, blessing);
  },

  reply: async (id: string, reply: { adminReply: string; adminReplyImageUrl?: string }): Promise<{ success: boolean; data: BlessingRequest; message: string }> => {
    return apiClient.put(`${API_ENDPOINTS.BLESSINGS}/${id}/reply`, reply);
  },

  updateStatus: async (id: string, status: string): Promise<{ success: boolean; data: BlessingRequest; message: string }> => {
    return apiClient.put(`${API_ENDPOINTS.BLESSINGS}/${id}/status`, { status });
  },
};

