import apiClient from "./client";
import { API_ENDPOINTS } from "@/utils/constants";

export type SearchHit = {
  id: string;
  title: string;
  subtitle?: string | null;
  kind: "person" | "group" | "event" | "household";
};

export type GlobalSearchResult = {
  people: SearchHit[];
  groups: SearchHit[];
  events: SearchHit[];
  households: SearchHit[];
};

export const searchAPI = {
  global: async (
    q: string,
    limit = 8
  ): Promise<{ success: boolean; data: GlobalSearchResult; message: string }> => {
    return apiClient.get(API_ENDPOINTS.SEARCH, {
      params: { q: q.trim(), limit },
    });
  },
};
