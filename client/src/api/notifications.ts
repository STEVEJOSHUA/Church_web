import apiClient from "./client";

export interface PushConfig {
  enabled: boolean;
  publicKey: string | null;
}

export const notificationsAPI = {
  config: async (): Promise<{ success: boolean; data: PushConfig }> => apiClient.get("/notifications/config"),
  status: async (): Promise<{ success: boolean; data: { enabled: boolean; devices: number } }> => apiClient.get("/notifications/status"),
  subscribe: async (subscription: PushSubscriptionJSON) => apiClient.post("/notifications/subscribe", subscription),
  unsubscribe: async (endpoint: string) => apiClient.post("/notifications/unsubscribe", { endpoint }),
  test: async (): Promise<{ success: boolean; message: string }> => apiClient.post("/notifications/test"),
};
