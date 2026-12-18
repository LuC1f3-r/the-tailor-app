import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Customer, CustomerCreateInput, CustomerListItem, CustomerStats, CustomerUpdateInput, PaginatedResponse } from "@/types";

export function useCustomers(params: { search?: string; page: number; pageSize: number }) {
  return useQuery({
    queryKey: ["customers", params],
    queryFn: async () => {
      const res = await api.customers.list(params);
      if (!res.success) throw new Error(res.error);
      return res.data as PaginatedResponse<CustomerListItem>;
    },
  });
}

export function useCustomer(id: string) {
  return useQuery({
    queryKey: ["customers", id],
    queryFn: async () => {
      const res = await api.customers.get(id);
      if (!res.success) throw new Error(res.error);
      return res.data as Customer;
    },
    enabled: !!id,
  });
}

// Under "orders" so every order or payment change refreshes it.
export function useCustomerStats(id: string | null) {
  return useQuery({
    queryKey: ["orders", "customer-stats", id],
    queryFn: async () => {
      const res = await api.customers.stats(id as string);
      if (!res.success) throw new Error(res.error);
      return res.data as CustomerStats;
    },
    enabled: !!id,
  });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CustomerCreateInput) => {
      const res = await api.customers.create(input);
      if (!res.success) throw new Error(res.error);
      return res.data as Customer;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      queryClient.invalidateQueries({ queryKey: ["orders", "dashboard"] }); // customer counts
    },
  });
}

export function useUpdateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: CustomerUpdateInput }) => {
      const res = await api.customers.update(id, input);
      if (!res.success) throw new Error(res.error);
      return res.data as Customer;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      queryClient.invalidateQueries({ queryKey: ["orders", "dashboard"] }); // customer counts
      queryClient.invalidateQueries({ queryKey: ["customers", id] });
    },
  });
}

export function useDeleteCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.customers.delete(id);
      if (!res.success) throw new Error(res.error);
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      queryClient.invalidateQueries({ queryKey: ["orders", "dashboard"] }); // customer counts
    },
  });
}