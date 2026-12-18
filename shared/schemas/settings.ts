import { z } from "zod";

export const settingsSchema = z.object({
  backup_folder: z.string().optional(),
  upi_vpa: z.string().optional(),
  business_name: z.string().max(100).optional(),
  business_phone: z.string().max(30).optional(),
  business_address: z.string().max(300).optional(),
  // Invoice footer: one term per line.
  invoice_terms: z.string().max(2000).optional(),
  // Shop logo for the invoice: a small JPEG/PNG data URL, or "" for none.
  shop_logo: z
    .string()
    .max(600_000, "Logo is too large")
    .refine((v) => v === "" || /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(v), "Logo must be an image")
    .optional(),
  theme: z.enum(["light", "dark", "system"]).default("system"),
  backup_retention_count: z.number().int().min(1).max(100).default(20),
});

export type SettingsInput = z.infer<typeof settingsSchema>;
