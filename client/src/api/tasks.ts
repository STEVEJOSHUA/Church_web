import apiClient from "./client";
import { API_ENDPOINTS } from "@/utils/constants";

export interface Task {
  id: string;
  title: string;
  description: string;
  status: "open" | "in-progress" | "completed" | "cancelled";
  priority: "low" | "medium" | "high";
  assignedToId: string;
  assignedToType: "person" | "group";
  dueDate: string;
  createdBy: string | null;
  createdByName?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export const tasksAPI = {
  getAll: async (params?: {
    skip?: number;
    limit?: number;
    status?: string;
    priority?: string;
  }): Promise<{ success: boolean; data: Task[]; message: string }> => {
    return apiClient.get(API_ENDPOINTS.TASKS, { params });
  },

  getById: async (id: string): Promise<{ success: boolean; data: Task; message: string }> => {
    return apiClient.get(`${API_ENDPOINTS.TASKS}/${id}`);
  },

  create: async (task: Partial<Task>): Promise<{ success: boolean; data: Task; message: string }> => {
    return apiClient.post(API_ENDPOINTS.TASKS, task);
  },

  update: async (id: string, task: Partial<Task>): Promise<{ success: boolean; data: Task; message: string }> => {
    return apiClient.put(`${API_ENDPOINTS.TASKS}/${id}`, task);
  },

  delete: async (id: string): Promise<{ success: boolean; data: { id: string }; message: string }> => {
    return apiClient.delete(`${API_ENDPOINTS.TASKS}/${id}`);
  },
};

