import apiClient from "./client";
import type { Person } from "./people";
import { API_ENDPOINTS } from "@/utils/constants";

export interface Household {
  id: string;
  name: string;
  address: {
    street: string;
    city: string;
    state: string;
    zip: string;
  };
  phone: string;
  email: string | null;
  memberIds: string[];
  members?: Person[];
  headOfHousehold: string;
  femaleHeadOfHousehold?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface FamilyTree {
  household: Household;
  members: Person[];
}

export const householdsAPI = {
  getAll: async (params?: {
    skip?: number;
    limit?: number;
  }): Promise<{ success: boolean; data: Household[]; message: string }> => {
    return apiClient.get(API_ENDPOINTS.HOUSEHOLDS, { params });
  },

  getById: async (id: string): Promise<{ success: boolean; data: Household; message: string }> => {
    return apiClient.get(`${API_ENDPOINTS.HOUSEHOLDS}/${id}`);
  },

  getFamilyTree: async (id: string): Promise<{ success: boolean; data: FamilyTree; message: string }> => {
    return apiClient.get(`${API_ENDPOINTS.HOUSEHOLDS}/${id}/family-tree`);
  },

  create: async (household: Partial<Household>): Promise<{ success: boolean; data: Household; message: string }> => {
    return apiClient.post(API_ENDPOINTS.HOUSEHOLDS, household);
  },

  fromMarriage: async (body: {
    personId: string;
    spousePersonId?: string;
    newSpouse?: Record<string, unknown>;
    weddingDate: string;
  }): Promise<{ success: boolean; data: Household & { members?: unknown[] }; message: string }> => {
    return apiClient.post(`${API_ENDPOINTS.HOUSEHOLDS}/from-marriage`, body);
  },

  update: async (id: string, household: Partial<Household>): Promise<{ success: boolean; data: Household; message: string }> => {
    return apiClient.put(`${API_ENDPOINTS.HOUSEHOLDS}/${id}`, household);
  },

  delete: async (id: string): Promise<{ success: boolean; data: { id: string }; message: string }> => {
    return apiClient.delete(`${API_ENDPOINTS.HOUSEHOLDS}/${id}`);
  },
};

