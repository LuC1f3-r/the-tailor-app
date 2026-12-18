import { ipcMain } from "electron";
import { ZodError } from "zod";
import {
  listMeasurementsByCustomer,
  getMeasurementWithDetails,
  getMeasurementValues,
  createMeasurement,
  updateMeasurement,
  deleteMeasurement,
} from "../db/queries/measurements.js";
import {
  measurementCreateSchema,
  measurementUpdateSchema,
} from "../../shared/schemas/measurement.js";

export function registerMeasurementHandlers() {
  ipcMain.handle("measurements:listByCustomer", async (_event, customerId: string) => {
    try {
      const data = listMeasurementsByCustomer(customerId);
      return { success: true, data };
    } catch (error) {
      console.error("[measurements:listByCustomer]", error);
      return { success: false, error: "Failed to list measurements" };
    }
  });

  ipcMain.handle("measurements:get", async (_event, id: string) => {
    try {
      const data = getMeasurementWithDetails(id);
      if (!data) return { success: false, error: "Measurement not found" };
      return { success: true, data };
    } catch (error) {
      console.error("[measurements:get]", error);
      return { success: false, error: "Failed to get measurement" };
    }
  });

  ipcMain.handle("measurements:getValues", async (_event, id: string) => {
    try {
      const data = getMeasurementValues(id);
      return { success: true, data };
    } catch (error) {
      console.error("[measurements:getValues]", error);
      return { success: false, error: "Failed to get measurement values" };
    }
  });

  ipcMain.handle("measurements:create", async (_event, input: unknown) => {
    try {
      const parsed = measurementCreateSchema.parse(input);
      const data = createMeasurement(parsed);
      return { success: true, data };
    } catch (error) {
      console.error("[measurements:create]", error);
      return { success: false, error: error instanceof ZodError ? error.issues[0]?.message ?? "Invalid measurement" : "Failed to create measurement" };
    }
  });

  ipcMain.handle("measurements:update", async (_event, id: string, input: unknown) => {
    try {
      const parsed = measurementUpdateSchema.parse(input);
      const data = updateMeasurement(id, parsed);
      if (!data) return { success: false, error: "Measurement not found" };
      return { success: true, data };
    } catch (error) {
      console.error("[measurements:update]", error);
      return { success: false, error: error instanceof ZodError ? error.issues[0]?.message ?? "Invalid measurement" : "Failed to update measurement" };
    }
  });

  ipcMain.handle("measurements:delete", async (_event, id: string) => {
    try {
      const success = deleteMeasurement(id);
      if (!success) return { success: false, error: "Measurement not found" };
      return { success: true };
    } catch (error) {
      console.error("[measurements:delete]", error);
      return { success: false, error: "Failed to delete measurement" };
    }
  });
}
