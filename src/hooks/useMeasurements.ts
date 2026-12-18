import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  Measurement,
  MeasurementWithTemplate,
  MeasurementWithDetails,
  MeasurementValueWithField,
  MeasurementCreateInput,
  MeasurementUpdateInput,
} from "@/types";

export function useMeasurementsByCustomer(customerId: string | null) {
  return useQuery({
    queryKey: ["measurements", "customer", customerId],
    queryFn: async () => {
      const res = await api.measurements.listByCustomer(customerId as string);
      if (!res.success) throw new Error(res.error);
      return res.data as MeasurementWithTemplate[];
    },
    enabled: !!customerId,
  });
}

export function useMeasurement(id: string | null) {
  return useQuery({
    queryKey: ["measurements", id],
    queryFn: async () => {
      const res = await api.measurements.get(id as string);
      if (!res.success) throw new Error(res.error);
      return res.data as MeasurementWithDetails;
    },
    enabled: !!id,
  });
}

export function useMeasurementValues(id: string | null) {
  return useQuery({
    queryKey: ["measurementValues", id],
    queryFn: async () => {
      const res = await api.measurements.getValues(id as string);
      if (!res.success) throw new Error(res.error);
      return res.data as MeasurementValueWithField[];
    },
    enabled: !!id,
  });
}

export function useCreateMeasurement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: MeasurementCreateInput) => {
      const res = await api.measurements.create(input);
      if (!res.success) throw new Error(res.error);
      return res.data as Measurement;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["measurements", "customer", data.customer_id] });
    },
  });
}

export function useUpdateMeasurement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: MeasurementUpdateInput }) => {
      const res = await api.measurements.update(id, input);
      if (!res.success) throw new Error(res.error);
      return res.data as Measurement;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["measurements", "customer", data.customer_id] });
      queryClient.invalidateQueries({ queryKey: ["measurements", data.id] });
      queryClient.invalidateQueries({ queryKey: ["measurementValues", data.id] });
    },
  });
}

export function useDeleteMeasurement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.measurements.delete(id);
      if (!res.success) throw new Error(res.error);
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["measurements"] });
    },
  });
}
