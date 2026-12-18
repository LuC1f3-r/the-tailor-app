import { ipcMain } from "electron";
import { ZodError } from "zod";
import { listCostDefaults, setCostDefaults } from "../db/queries/costs.js";
import { costLinesSchema } from "../../shared/schemas/cost.js";

export function registerCostHandlers() {
  ipcMain.handle("costDefaults:list", async () => {
    try {
      return { success: true, data: listCostDefaults() };
    } catch (error) {
      console.error("[costDefaults:list]", error);
      return { success: false, error: "Failed to load making costs" };
    }
  });

  ipcMain.handle("costDefaults:set", async (_event, templateId: string, lines: unknown) => {
    try {
      const data = setCostDefaults(templateId, costLinesSchema.parse(lines));
      if (!data) return { success: false, error: "Garment not found" };
      return { success: true, data };
    } catch (error) {
      console.error("[costDefaults:set]", error);
      if (error instanceof ZodError) return { success: false, error: error.issues[0]?.message ?? "Invalid cost" };
      return { success: false, error: "Failed to save making costs" };
    }
  });
}
