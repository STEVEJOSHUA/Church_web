import { useQuery } from "@tanstack/react-query";
import { settingsAPI } from "@/api/settings";
import { APP_NAME } from "@/hooks/useChurchName";

export const LEGAL_LAST_UPDATED = "22 November 2026";

export function useLegalInfo() {
  const { data } = useQuery({ queryKey: ["settings", "public"], queryFn: () => settingsAPI.getPublic(), staleTime: 5 * 60_000, retry: false });
  const s = data?.data;
  const churchName = s?.churchName?.trim() || APP_NAME;
  const contactEmail = s?.contactEmail?.trim() || "";
  const phone = s?.phone?.trim() || "";
  const address = s?.address?.trim() || "";
  return { churchName, contactEmail, phone, address };
}
