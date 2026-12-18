import { z } from "zod";

// Blank form fields arrive as "" — store those as NULL.
const optionalText = (max: number) =>
  z.string().trim().max(max).optional().transform((v) => (v === "" ? undefined : v));

export const customerCreateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  phone: z.string().trim().min(10, "Phone number too short").max(20),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  address: optionalText(500),
  notes: optionalText(1000),
  // Not in the future; 1900 onwards.
  dob: z
    .number()
    .int()
    .min(new Date(1900, 0, 1).getTime(), "Date of birth is too early")
    .refine((v) => v <= Date.now() + 86400000, "Date of birth can't be in the future")
    .nullable()
    .optional(),
  gender: z.enum(["male", "female", "other"]).nullable().optional(),
  city: optionalText(100),
  state: optionalText(100),
  postal_code: z
    .string()
    .trim()
    .regex(/^[0-9A-Za-z -]{0,12}$/, "Invalid postal code")
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
});

export const customerUpdateSchema = customerCreateSchema.partial();

export type CustomerCreateInput = z.infer<typeof customerCreateSchema>;
export type CustomerUpdateInput = z.infer<typeof customerUpdateSchema>;
