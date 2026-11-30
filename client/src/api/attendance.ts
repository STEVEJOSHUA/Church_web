import apiClient from "./client";
import { API_ENDPOINTS } from "@/utils/constants";

export interface AttendanceRecord {
  id: string;
  personId: string;
  eventId: string;
  checkInTime: string;
  checkOutTime?: string;
  notes?: string;
  createdAt?: string;
}

export interface EventAttendance {
  eventId: string;
  eventTitle: string;
  totalAttendees: number;
  records: AttendanceRecord[];
}

export const attendanceAPI = {
  getEventAttendance: async (eventId: string): Promise<{ success: boolean; data: EventAttendance; message: string }> => {
    return apiClient.get(`${API_ENDPOINTS.ATTENDANCE}/events/${eventId}`);
  },

  getPersonAttendance: async (personId: string): Promise<{ success: boolean; data: AttendanceRecord[]; message: string }> => {
    return apiClient.get(`${API_ENDPOINTS.ATTENDANCE}/person/${personId}`);
  },

  markAttendance: async (eventId: string, personIds: string[]): Promise<{ success: boolean; data: AttendanceRecord[]; message: string }> => {
    return apiClient.post(`${API_ENDPOINTS.ATTENDANCE}/events/${eventId}`, {
      personIds,
      eventId,
    });
  },
};

