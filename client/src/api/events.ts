import apiClient from "./client";
import { API_ENDPOINTS } from "@/utils/constants";

export interface Event {
  id: string;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  location: {
    name: string;
    address: string;
    city: string;
    state: string;
  };
  category: string;
  capacity?: number;
  isPublic: boolean;
  requiresRSVP: boolean;
  groupId?: string;
  status: "upcoming" | "ongoing" | "completed" | "cancelled";
  attendeeCount: number;
  attendeeIds: string[];
  createdBy: string | null;
  createdByName?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export const eventsAPI = {
  getAll: async (params?: {
    skip?: number;
    limit?: number;
    status?: string;
  }): Promise<{ success: boolean; data: Event[]; message: string }> => {
    return apiClient.get(API_ENDPOINTS.EVENTS, { params });
  },

  getById: async (id: string): Promise<{ success: boolean; data: Event; message: string }> => {
    return apiClient.get(`${API_ENDPOINTS.EVENTS}/${id}`);
  },

  create: async (event: Partial<Event>): Promise<{ success: boolean; data: Event; message: string }> => {
    return apiClient.post(API_ENDPOINTS.EVENTS, event);
  },

  update: async (id: string, event: Partial<Event>): Promise<{ success: boolean; data: Event; message: string }> => {
    return apiClient.put(`${API_ENDPOINTS.EVENTS}/${id}`, event);
  },

  delete: async (id: string): Promise<{ success: boolean; data: { id: string }; message: string }> => {
    return apiClient.delete(`${API_ENDPOINTS.EVENTS}/${id}`);
  },

  rsvp: async (eventId: string): Promise<{ success: boolean; data: Event; message: string }> => {
    return apiClient.post(`${API_ENDPOINTS.EVENTS}/${eventId}/rsvp`);
  },

  cancelRSVP: async (eventId: string): Promise<{ success: boolean; data: Event; message: string }> => {
    return apiClient.delete(`${API_ENDPOINTS.EVENTS}/${eventId}/rsvp`);
  },
};

