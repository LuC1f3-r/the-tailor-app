import { z } from "zod";

export const templateFieldSchema = z.object({
  label: z.string().min(1).max(50),
  unit: z.string().min(1).max(10).default("inches"),
  sort_order: z.number().int().min(0),
});

export const templateCreateSchema = z.object({
  name: z.string().min(1, "Template name is required").max(100),
  fields: z.array(templateFieldSchema).min(1, "At least one field is required"),
});

export const templateUpdateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  fields: z.array(templateFieldSchema.extend({ id: z.string().optional() })).optional(),
});

export type TemplateCreateInput = z.infer<typeof templateCreateSchema>;
export type TemplateUpdateInput = z.infer<typeof templateUpdateSchema>;