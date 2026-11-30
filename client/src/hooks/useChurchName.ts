import { useQuery } from "@tanstack/react-query";
import { settingsAPI } from "@/api/settings";

export const APP_NAME = import.meta.env.VITE_APP_NAME || "Church Portal";

export function useChurchName(fallback = APP_NAME) {
  const { data } = useQuery({
    queryKey: ["settings", "public"],
    queryFn: () => settingsAPI.getPublic(),
    staleTime: 5 * 60_000,
    retry: false,
  });
  return data?.data?.churchName?.trim() || fallback;
}
