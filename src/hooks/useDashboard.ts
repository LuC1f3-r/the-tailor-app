import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { DashboardSummary } from "@shared/dashboard";

// Money and counts move with every order/payment change, so this sits under the "orders" key
// and refreshes whenever those mutations invalidate it.
export function useDashboard(month: string) {
  return useQuery({
    queryKey: ["orders", "dashboard", month],
    queryFn: async () => {
      const res = await api.dashboard.summary(month);
      if (!res.success) throw new Error(res.error);
      return res.data as DashboardSummary;
    },
  });
}
