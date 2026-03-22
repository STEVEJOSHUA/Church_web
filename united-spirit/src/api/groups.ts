import apiClient from "./client";
import { API_ENDPOINTS } from "@/utils/constants";

export interface Group {
  id: string;
  name: string;
  description: string;
  category: string;
  memberIds: string[];
  memberCount: number;
  leaderId?: string;
  photo?: string;
  trackAttendance: boolean;
  tags: string[];
  createdAt?: string;
  updatedAt?: string;
}

export const groupsAPI = {
  getAll: async (params?: {
    skip?: number;
    limit?: number;
    category?: string;
  }): Promise<{ success: boolean; data: Group[]; message: string }> => {
    return apiClient.get(API_ENDPOINTS.GROUPS, { params });
  },

  getById: async (id: string): Promise<{ success: boolean; data: Group; message: string }> => {
    return apiClient.get(`${API_ENDPOINTS.GROUPS}/${id}`);
  },

  create: async (group: Partial<Group>): Promise<{ success: boolean; data: Group; message: string }> => {
    return apiClient.post(API_ENDPOINTS.GROUPS, group);
  },

  update: async (id: string, group: Partial<Group>): Promise<{ success: boolean; data: Group; message: string }> => {
    return apiClient.put(`${API_ENDPOINTS.GROUPS}/${id}`, group);
  },

  delete: async (id: string): Promise<{ success: boolean; data: { id: string }; message: string }> => {
    return apiClient.delete(`${API_ENDPOINTS.GROUPS}/${id}`);
  },

  addMember: async (groupId: string, personId: string): Promise<{ success: boolean; data: Group; message: string }> => {
    return apiClient.post(`${API_ENDPOINTS.GROUPS}/${groupId}/members/${personId}`);
  },

  removeMember: async (groupId: string, personId: string): Promise<{ success: boolean; data: Group; message: string }> => {
    return apiClient.delete(`${API_ENDPOINTS.GROUPS}/${groupId}/members/${personId}`);
  },
};

