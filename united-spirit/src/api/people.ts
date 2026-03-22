import apiClient from "./client";
import { API_ENDPOINTS } from "@/utils/constants";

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
  gender: "male" | "female";
  maritalStatus: "single" | "married" | "widowed" | "divorced";
  householdId?: string;
  role: "head" | "spouse" | "child" | "parent" | "relative";
  groups: string[];
  avatar?: string;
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
    groupId?: string;
    gender?: string;
    search?: string;
  }): Promise<{ success: boolean; data: Person[]; message: string }> => {
    return apiClient.get(API_ENDPOINTS.PEOPLE, { params });
  },

  getById: async (id: string): Promise<{ success: boolean; data: Person; message: string }> => {
    return apiClient.get(`${API_ENDPOINTS.PEOPLE}/${id}`);
  },

  create: async (person: Partial<Person>): Promise<{ success: boolean; data: Person; message: string }> => {
    return apiClient.post(API_ENDPOINTS.PEOPLE, person);
  },

  update: async (id: string, person: Partial<Person>): Promise<{ success: boolean; data: Person; message: string }> => {
    return apiClient.put(`${API_ENDPOINTS.PEOPLE}/${id}`, person);
  },

  delete: async (id: string): Promise<{ success: boolean; data: { id: string }; message: string }> => {
    return apiClient.delete(`${API_ENDPOINTS.PEOPLE}/${id}`);
  },
};

