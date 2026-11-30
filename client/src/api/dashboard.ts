import apiClient from "./client";
import { API_ENDPOINTS } from "@/utils/constants";

export interface CelebrationEntry {
  id: string;
  firstName: string;
  lastName: string;
  eventType: "birthday" | "wedding";
  eventDate: string;
  daysUntil: number;
  avatar?: string;
}

export interface AdminDashboardStats {
  totalMembers: number;
  totalFamilies: number;
  totalGroups: number;
  upcomingEvents: number;
  pendingTasks: number;
  pendingBlessings: number;
  averageAttendance: number;
  newMembersThisMonth: number;
  upcomingBirthdays: CelebrationEntry[];
  upcomingWeddings: CelebrationEntry[];
}

export interface UserDashboardStats {
  householdMembers: number;
  myGroups: number;
  upcomingEvents: number;
  myTasks: number;
  myBlessingRequests: number;
  recentAnnouncements: unknown[];
}

export const dashboardAPI = {
  getAdminStats: async (): Promise<{ success: boolean; data: AdminDashboardStats; message: string }> => {
    return apiClient.get(API_ENDPOINTS.DASHBOARD.ADMIN);
  },

  getUserStats: async (): Promise<{ success: boolean; data: UserDashboardStats; message: string }> => {
    return apiClient.get(API_ENDPOINTS.DASHBOARD.USER);
  },
};
