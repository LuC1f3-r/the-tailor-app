import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  Order,
  OrderItem,
  OrderWithSummary,
  OrderWithDetails,
  OrderStatus,
  ItemStatus,
  PaginatedResponse,
  OrderCreateInput,
  OrderUpdateInput,
  OrderItemCreateInput,
  OrderItemUpdateInput,
  Payment,
  PaymentWithOrder,
  OrderTabCounts,
} from "@/types";
import type { OrderListParams, PaymentCreateInput } from "@shared/types/ipc";

export type { OrderListParams };

export function useOrdersList(params: OrderListParams) {
  return useQuery({
    queryKey: ["orders", "list", params],
    queryFn: async () => {
      const res = await api.orders.list(params);
      if (!res.success) throw new Error(res.error);
      return res.data as PaginatedResponse<OrderWithSummary>;
    },
  });
}

export function useOrderTabCounts(params: { search?: string; customerId?: string }) {
  return useQuery({
    queryKey: ["orders", "tabCounts", params],
    queryFn: async () => {
      const res = await api.orders.tabCounts(params);
      if (!res.success) throw new Error(res.error);
      return res.data as OrderTabCounts;
    },
  });
}

export function useOrder(id: string | null) {
  return useQuery({
    queryKey: ["orders", id],
    queryFn: async () => {
      const res = await api.orders.get(id as string);
      if (!res.success) throw new Error(res.error);
      return res.data as OrderWithDetails;
    },
    enabled: !!id,
  });
}

export function useCreateOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: OrderCreateInput) => {
      const res = await api.orders.create(input);
      if (!res.success) throw new Error(res.error);
      return res.data as Order;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

export function useUpdateOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: OrderUpdateInput }) => {
      const res = await api.orders.update(id, input);
      if (!res.success) throw new Error(res.error);
      return res.data as Order;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: OrderStatus }) => {
      const res = await api.orders.updateStatus(id, status);
      if (!res.success) throw new Error(res.error);
      return res.data as Order;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

export function useConfirmOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.orders.confirm(id);
      if (!res.success) throw new Error(res.error);
      return res.data as Order;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

export function useDeleteOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.orders.delete(id);
      if (!res.success) throw new Error(res.error);
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

export function useCreateOrderItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: OrderItemCreateInput) => {
      const res = await api.orderItems.create(input);
      if (!res.success) throw new Error(res.error);
      return res.data as OrderItem;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

export function useUpdateOrderItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: OrderItemUpdateInput }) => {
      const res = await api.orderItems.update(id, input);
      if (!res.success) throw new Error(res.error);
      return res.data as OrderItem;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

export function useUpdateOrderItemStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: ItemStatus }) => {
      const res = await api.orderItems.updateStatus(id, status);
      if (!res.success) throw new Error(res.error);
      return res.data as OrderItem;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

export function useDeleteOrderItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.orderItems.delete(id);
      if (!res.success) throw new Error(res.error);
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

export function usePaymentsByCustomer(customerId: string | null) {
  return useQuery({
    queryKey: ["payments", "customer", customerId],
    queryFn: async () => {
      const res = await api.payments.listByCustomer(customerId as string);
      if (!res.success) throw new Error(res.error);
      return res.data as PaymentWithOrder[];
    },
    enabled: !!customerId,
  });
}

export function useCreatePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: PaymentCreateInput) => {
      const res = await api.payments.create(input);
      if (!res.success) throw new Error(res.error);
      return res.data as Payment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["payments"] });
    },
  });
}

export function useDeletePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.payments.delete(id);
      if (!res.success) throw new Error(res.error);
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["payments"] });
    },
  });
}
