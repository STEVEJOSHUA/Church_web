import apiClient from "./client";
import { API_BASE_URL, API_ENDPOINTS } from "@/utils/constants";

export const PEOPLE_DIRECTORY_LIST_PARAMS = { limit: 3000, skip: 0 } as const;

export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  middleName?: string;
  nickName?: string;
  email: string;
  phone: string;
  mobilePhone?: string;
  birthDate: string;
  weddingDate?: string;
  gender: "male" | "female";
  maritalStatus: "single" | "married" | "widowed" | "divorced";
  householdId?: string;
  originHouseholdId?: string;
  role: "head" | "spouse" | "child" | "parent" | "relative";
  groups: string[];
  areaId?: string;
  avatar?: string;
  baptismCertificate?: string;
  address: {
    street: string;
    city: string;
    state: string;
    zip: string;
  };
  joinDate: string;
  isActive: boolean;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export const peopleAPI = {
  getAll: async (params?: {
    skip?: number;
    limit?: number;
    householdId?: string;
    householdIds?: string[];
    groupId?: string;
    groupIds?: string[];
    areaId?: string;
    areaIds?: string[];
    gender?: string;
    genders?: string[];
    maritalStatus?: string;
    maritalStatuses?: string[];
    role?: string;
    roles?: string[];
    isActive?: boolean;
    search?: string;
    q?: string;
  }): Promise<{
    success: boolean;
    data: Person[];
    message: string;
    pagination?: { total: number; skip: number; limit: number; hasMore: boolean };
  }> => {
    return apiClient.get(API_ENDPOINTS.PEOPLE, { params });
  },

  getById: async (id: string): Promise<{ success: boolean; data: Person; message: string }> => {
    return apiClient.get(`${API_ENDPOINTS.PEOPLE}/${id}`);
  },

  create: async (person: Partial<Person> & { portalPassword?: string }): Promise<{ success: boolean; data: Person; message: string }> => {
    return apiClient.post(API_ENDPOINTS.PEOPLE, person);
  },

  update: async (id: string, person: Partial<Person>): Promise<{ success: boolean; data: Person; message: string }> => {
    return apiClient.put(`${API_ENDPOINTS.PEOPLE}/${id}`, person);
  },

  savePortalAccount: async (id: string, body: { password?: string; mobile?: string }): Promise<{ success: boolean; data: unknown; message: string }> => {
    return apiClient.put(`${API_ENDPOINTS.PEOPLE}/${id}/portal-account`, body);
  },

  delete: async (id: string): Promise<{ success: boolean; data: { id: string }; message: string }> => {
    return apiClient.delete(`${API_ENDPOINTS.PEOPLE}/${id}`);
  },

  downloadBaptismCertificate: async (personId: string): Promise<Blob> => {
    const token = localStorage.getItem("access_token");
    const res = await fetch(`${API_BASE_URL}${API_ENDPOINTS.PEOPLE}/${personId}/baptism-certificate`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Download failed" }));
      throw new Error(err.detail || "Download failed");
    }
    return res.blob();
  },
};
