import { z } from "zod";

export const costCategorySchema = z.enum(["labour", "fabric", "material", "other"]);

// One making-cost line. `amount` is per piece.
export const costLineSchema = z.object({
  category: costCategorySchema,
  label: z.string().trim().min(1, "Cost name is required").max(100),
  amount: z.number().min(0, "Cost can't be negative"),
});

export const costLinesSchema = z.array(costLineSchema).max(30);

export type CostLineInput = z.infer<typeof costLineSchema>;
