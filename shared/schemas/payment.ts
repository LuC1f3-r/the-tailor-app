import { z } from "zod";

export const paymentMethodSchema = z.enum(["cash", "upi", "card", "bank"]);

export const paymentCreateSchema = z.object({
  order_id: z.string().min(1),
  amount: z.number().min(0.01, "Amount must be greater than 0"),
  method: paymentMethodSchema,
  // Reference for any non-cash method (UPI txn id, card slip no., bank UTR).
  upi_ref: z.string().max(100).optional(),
  paid_at: z.number().int(),
  note: z.string().max(500).optional(),
});

export type PaymentCreateInput = z.infer<typeof paymentCreateSchema>;