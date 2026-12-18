import { z } from "zod";
import { costLinesSchema } from "./cost.js";
import { paymentMethodSchema } from "./payment.js";

export const orderStatusSchema = z.enum([
  "accepted",
  "cutting",
  "stitching",
  "finishing",
  "ready",
  "delivered",
  "cancelled",
]);
export const itemStatusSchema = z.enum(["accepted", "cutting", "stitching", "finishing", "ready", "delivered"]);
export const workTypeSchema = z.enum(["stitching", "alteration"]);

// Extra billed to the customer for one item (whole amount, not per piece).
export const chargeLineSchema = z.object({
  label: z.string().trim().min(1, "Charge name is required").max(100),
  amount: z.number().min(0, "Charge can't be negative"),
});
export const chargeLinesSchema = z.array(chargeLineSchema).max(20);

// { "shirt.collar": "Mandarin" }; keys and choices come from shared/data/stitchOptions.
export const stitchOptionsSchema = z
  .record(z.string().min(1).max(60), z.string().min(1).max(60))
  .refine((o) => Object.keys(o).length <= 60, "Too many stitch options");

// Shared by item create/update. Dates are unix ms; a null delivery date follows the order's.
const itemDetailFields = {
  work_type: workTypeSchema.optional(),
  trial_date: z.number().int().nullable().optional(),
  delivery_date: z.number().int().nullable().optional(),
  is_priority: z.boolean().optional(),
  special_instructions: z.string().max(800).nullable().optional(),
  stitch_options: stitchOptionsSchema.optional(),
  charges: chargeLinesSchema.optional(),
};

export const orderItemInputSchema = z.object({
  template_id: z.string().min(1),
  measurement_id: z.string().min(1).optional(),
  description: z.string().min(1).max(200),
  qty: z.number().int().min(1).default(1),
  unit_price: z.number().min(0),
  // Omitted => the garment's default making costs are copied in. [] => no cost.
  costs: costLinesSchema.optional(),
  ...itemDetailFields,
});

export const orderCreateSchema = z.object({
  customer_id: z.string().min(1),
  order_date: z.number().int(),
  delivery_date: z.number().int(),
  notes: z.string().max(1000).optional(),
  items: z.array(orderItemInputSchema).min(1, "At least one item is required"),
  // Drafts get a DRAFT- placeholder number until confirmed.
  is_draft: z.boolean().optional(),
  // Money taken when the order is booked; recorded as the order's first payment.
  advance: z
    .object({
      amount: z.number().positive("Advance must be more than 0"),
      method: paymentMethodSchema,
      upi_ref: z.string().max(100).optional(),
    })
    .optional(),
});

export const orderUpdateSchema = z.object({
  delivery_date: z.number().int().optional(),
  notes: z.string().max(1000).optional(),
  status: orderStatusSchema.optional(),
});

export const orderItemCreateSchema = z.object({
  order_id: z.string().min(1),
  template_id: z.string().min(1),
  measurement_id: z.string().min(1).optional(),
  description: z.string().min(1).max(200),
  qty: z.number().int().min(1).default(1),
  unit_price: z.number().min(0),
  costs: costLinesSchema.optional(),
  ...itemDetailFields,
});

export const orderItemUpdateSchema = z.object({
  description: z.string().min(1).max(200).optional(),
  qty: z.number().int().min(1).optional(),
  unit_price: z.number().min(0).optional(),
  measurement_id: z.string().min(1).nullable().optional(),
  status: itemStatusSchema.optional(),
  notes: z.string().max(1000).optional(),
  // Replaces all cost lines when present.
  costs: costLinesSchema.optional(),
  // Charges likewise replace all charge lines when present.
  ...itemDetailFields,
});

export type OrderCreateInput = z.infer<typeof orderCreateSchema>;
export type OrderUpdateInput = z.infer<typeof orderUpdateSchema>;
export type OrderItemCreateInput = z.infer<typeof orderItemCreateSchema>;
export type OrderItemUpdateInput = z.infer<typeof orderItemUpdateSchema>;