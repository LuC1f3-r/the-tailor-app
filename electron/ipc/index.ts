import { ipcMain, dialog } from "electron";
import { registerCustomerHandlers } from "./customers.js";
import { registerTemplateHandlers, seedAdditionalGarments, seedBuiltinTemplates } from "./templates.js";
import { registerMeasurementHandlers } from "./measurements.js";
import { registerOrderHandlers } from "./orders.js";
import { registerCostHandlers } from "./costs.js";
import { registerDashboardHandlers } from "./dashboard.js";
import { registerBackupHandlers } from "./backup.js";
import { seedCostDefaults } from "../db/queries/costs.js";
import { db } from "../db/index.js";
import { settingsSchema } from "../../shared/schemas/settings.js";

type SettingsKey = keyof typeof settingsSchema.shape;

export function createApiHandlers() {
  // Seed built-in templates on startup
  seedBuiltinTemplates();
  seedAdditionalGarments();
  seedCostDefaults();

  registerCustomerHandlers();
  registerTemplateHandlers();
  registerDashboardHandlers();
  registerMeasurementHandlers();
  registerOrderHandlers();
  registerCostHandlers();
  registerBackupHandlers();

  registerSettingsHandlers();
}

function registerSettingsHandlers() {
  // Settings
  ipcMain.handle("settings:getAll", async () => {
    const row = db.prepare("SELECT key, value FROM settings").all() as Array<{ key: string; value: string }>;
    const data: Record<string, string> = {};
    for (const r of row) data[r.key] = r.value;
    return {
      success: true,
      data: {
        backup_folder: data.backup_folder || "",
        upi_vpa: data.upi_vpa || "",
        business_name: data.business_name || "",
        business_phone: data.business_phone || "",
        business_address: data.business_address || "",
        invoice_terms: data.invoice_terms || "",
        shop_logo: data.shop_logo || "",
        theme: (data.theme as "light" | "dark" | "system") || "system",
        backup_retention_count: parseInt(data.backup_retention_count || "20", 10),
      },
    };
  });
  ipcMain.handle("settings:set", async (_event, key: string, value: unknown) => {
    try {
      if (!(key in settingsSchema.shape)) return { success: false, error: `Unknown setting: ${key}` };
      // Validate just this one key; values are stored as plain strings (getAll parses them back).
      const parsed = settingsSchema.pick({ [key]: true } as Record<SettingsKey, true>).parse({ [key]: value });
      const raw = parsed[key as SettingsKey];
      const stored = raw === undefined ? "" : String(raw);
      db.prepare(
        "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
      ).run(key, stored);
      return { success: true };
    } catch (error) {
      console.error("[settings:set]", error);
      const issue = (error as { issues?: Array<{ message: string }> }).issues?.[0]?.message;
      return { success: false, error: issue ?? "Failed to save setting" };
    }
  });

  // Dialogs
  ipcMain.handle("dialog:selectFolder", async () => {
    const result = await dialog.showOpenDialog({ properties: ["openDirectory", "createDirectory"] });
    return { success: !result.canceled, data: result.filePaths[0] };
  });

  ipcMain.handle("dialog:saveFile", async (_event, options: Electron.SaveDialogOptions) => {
    const result = await dialog.showSaveDialog(options);
    return { success: !result.canceled, data: result.filePath };
  });
}