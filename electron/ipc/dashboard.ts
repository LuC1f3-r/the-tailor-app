import { ipcMain } from "electron";
import { dashboardSummary } from "../db/queries/dashboard.js";

export function registerDashboardHandlers() {
  ipcMain.handle("dashboard:summary", async (_event, month: unknown) => {
    if (typeof month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return { success: false, error: "Month must look like 2026-10" };
    }
    try {
      return { success: true, data: dashboardSummary(month) };
    } catch (error) {
      console.error("[dashboard:summary]", error);
      return { success: false, error: "Failed to load dashboard" };
    }
  });
}
