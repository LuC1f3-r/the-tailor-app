import { z } from "zod";

// Photo of the paper slip as a JPEG/PNG/WebP data URL (resized in the app; ~3 MB ceiling).
export const measurementPhotoSchema = z
  .string()
  .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "Photo must be an image")
  .max(4_000_000, "Photo is too large");

export const measurementCreateSchema = z.object({
  customer_id: z.string().min(1, "Customer is required"),
  template_id: z.string().min(1, "Template is required"),
  name: z.string().min(1, "Name is required").max(100),
  notes: z.string().max(1000).optional(),
  photo: measurementPhotoSchema.nullable().optional(),
  values: z.array(
    z.object({
      field_id: z.string().min(1),
      value: z.number(),
    })
  ),
});

export const measurementUpdateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  notes: z.string().max(1000).optional(),
  // null removes the photo; leaving it out keeps it.
  photo: measurementPhotoSchema.nullable().optional(),
  values: z
    .array(
      z.object({
        field_id: z.string().min(1),
        value: z.number(),
      })
    )
    .optional(),
});

export type MeasurementCreateInput = z.infer<typeof measurementCreateSchema>;
export type MeasurementUpdateInput = z.infer<typeof measurementUpdateSchema>;
