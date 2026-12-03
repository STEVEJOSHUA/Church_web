import apiClient from "./client";
import { API_BASE_URL, API_ENDPOINTS } from "@/utils/constants";

export const PEOPLE_DIRECTORY_LIST_PARAMS = { limit: 3000, skip: 0 } as const;

export type MissingDetail = "lastName" | "birthDate" | "weddingDate" | "family";

export interface Person {
  id: string;
  /** Given by the portal (M0001…); never edited or reused. */
  memberId?: string;
  /** Details not known yet (people added by bulk import). */
  missingDetails?: MissingDetail[];
  /** Family label from a bulk import whose family is not set up yet. */
  familyLabel?: string;
  /** Parents' family label from a bulk import, kept until it can be linked. */
  parentFamilyLabel?: string;
  firstName: string;
  lastName: string;
  middleName?: string;
  nickName?: string;
  email: string;
  phone: string;
  mobilePhone?: string;
  /** Empty when not known yet (bulk import). */
  birthDate: string | null;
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

export type ImportRowStatus = "ready" | "update" | "unchanged" | "error" | "imported" | "updated";

export interface ImportRowResult {
  row: number;
  name: string;
  family: string | null;
  role: Person["role"] | null;
  status: ImportRowStatus;
  errors: string[];
  warnings: string[];
  /** Existing member (update/unchanged) or the ID given when imported. */
  memberId?: string | null;
  /** What an update fills in (only empty details are filled). */
  changes?: string[];
  personId?: string;
}

export interface ImportFamily {
  label: string;
  name: string;
  /** new = household made now, existing = already in the portal, waiting = roles not complete yet. */
  status: "new" | "existing" | "waiting" | "single";
  reason: string;
  members: { row: number; name: string; role: Person["role"] | null; joins: boolean }[];
  parentFamilies: string[];
}

export interface ImportCheck {
  rows: ImportRowResult[];
  families: ImportFamily[];
  batches: number[][];
  summary: {
    total: number;
    ready: number;
    update: number;
    unchanged: number;
    errors: number;
    families: number;
    waiting: number;
    logins: number;
    warnings: number;
  };
}

export interface ImportCommit {
  rows: ImportRowResult[];
  families: Record<string, string>;
  summary: { people: number; updated: number; households: number; logins: number };
}

export const peopleAPI = {
  checkImport: async (rows: Record<string, unknown>[]): Promise<{ success: boolean; data: ImportCheck; message: string }> => {
    return apiClient.post(`${API_ENDPOINTS.PEOPLE}/import`, { rows });
  },

  commitImport: async (rows: Record<string, unknown>[], only: number[]): Promise<{ success: boolean; data: ImportCommit; message: string }> => {
    return apiClient.post(`${API_ENDPOINTS.PEOPLE}/import`, { rows, only, commit: true });
  },

  assignMemberIds: async (): Promise<{ success: boolean; data: { assigned: { id: string; memberId: string; name: string }[] }; message: string }> => {
    return apiClient.post(`${API_ENDPOINTS.PEOPLE}/member-ids/assign`);
  },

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

  create: async (person: Partial<Person> & { portalAccess?: boolean }): Promise<{ success: boolean; data: Person; message: string }> => {
    return apiClient.post(API_ENDPOINTS.PEOPLE, person);
  },

  update: async (id: string, person: Partial<Person>): Promise<{ success: boolean; data: Person; message: string }> => {
    return apiClient.put(`${API_ENDPOINTS.PEOPLE}/${id}`, person);
  },

  savePortalAccount: async (id: string, body: { mobile?: string } = {}): Promise<{ success: boolean; data: unknown; message: string }> => {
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
