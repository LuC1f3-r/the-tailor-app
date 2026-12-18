import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { CostLine, GarmentCostDefault } from "@/types";

export function useCostDefaults() {
  return useQuery({
    queryKey: ["costDefaults"],
    queryFn: async () => {
      const res = await api.costDefaults.list();
      if (!res.success) throw new Error(res.error);
      return res.data as GarmentCostDefault[];
    },
  });
}

export function useSetCostDefaults() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ templateId, lines }: { templateId: string; lines: CostLine[] }) => {
      const res = await api.costDefaults.set(templateId, lines);
      if (!res.success) throw new Error(res.error);
      return res.data as GarmentCostDefault[];
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["costDefaults"] });
    },
  });
}
