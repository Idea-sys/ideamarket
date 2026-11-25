import { useQuery } from "@tanstack/react-query";
import { getCurrentUserFn } from "@/server/auth.functions";

export const CURRENT_USER_QUERY_KEY = ["current-user"] as const;

export function useCurrentUser() {
  return useQuery({
    queryKey: CURRENT_USER_QUERY_KEY,
    queryFn: () => getCurrentUserFn(),
    retry: false,
  });
}
