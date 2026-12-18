import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  GarmentTemplate,
  GarmentTemplateWithFields,
  MeasurementField,
  TemplateCreateInput,
  TemplateUpdateInput,
} from "@/types";

export function useTemplates() {
  return useQuery({
    queryKey: ["templates"],
    queryFn: async () => {
      const res = await api.templates.list();
      if (!res.success) throw new Error(res.error);
      return res.data as GarmentTemplate[];
    },
  });
}

export function useTemplate(id: string | null) {
  return useQuery({
    queryKey: ["templates", id],
    queryFn: async () => {
      const res = await api.templates.get(id as string);
      if (!res.success) throw new Error(res.error);
      return res.data as GarmentTemplateWithFields;
    },
    enabled: !!id,
  });
}

export function useTemplateFields(templateId: string | null) {
  return useQuery({
    queryKey: ["templateFields", templateId],
    queryFn: async () => {
      const res = await api.templates.getFields(templateId as string);
      if (!res.success) throw new Error(res.error);
      return res.data as MeasurementField[];
    },
    enabled: !!templateId,
  });
}

export function useCreateTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: TemplateCreateInput) => {
      const res = await api.templates.create(input);
      if (!res.success) throw new Error(res.error);
      return res.data as GarmentTemplate;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["templates"] });
    },
  });
}

export function useUpdateTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: TemplateUpdateInput }) => {
      const res = await api.templates.update(id, input);
      if (!res.success) throw new Error(res.error);
      return res.data as GarmentTemplate;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ["templates"] });
      queryClient.invalidateQueries({ queryKey: ["templates", id] });
      queryClient.invalidateQueries({ queryKey: ["templateFields", id] });
    },
  });
}

export function useDeleteTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.templates.delete(id);
      if (!res.success) throw new Error(res.error);
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["templates"] });
    },
  });
}
