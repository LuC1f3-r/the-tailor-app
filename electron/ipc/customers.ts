import { ipcMain } from "electron";
import { ZodError } from "zod";
import { listCustomers, getCustomer, customerStats, createCustomer, updateCustomer, deleteCustomer } from "../db/queries/customers.js";
import { customerCreateSchema, customerUpdateSchema } from "../../shared/schemas/customer.js";

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ZodError) return error.issues[0]?.message ?? fallback;
  if (error instanceof Error && error.message.includes("UNIQUE constraint failed")) return "Phone number already exists";
  return fallback;
}

export function registerCustomerHandlers() {
  ipcMain.handle("customers:list", async (_event, params: { search?: string; page: number; pageSize: number }) => {
    try {
      const data = listCustomers(params);
      return { success: true, data };
    } catch (error) {
      console.error("[customers:list]", error);
      return { success: false, error: "Failed to list customers" };
    }
  });

  ipcMain.handle("customers:get", async (_event, id: string) => {
    try {
      const data = getCustomer(id);
      if (!data) return { success: false, error: "Customer not found" };
      return { success: true, data };
    } catch (error) {
      console.error("[customers:get]", error);
      return { success: false, error: "Failed to get customer" };
    }
  });

  ipcMain.handle("customers:stats", async (_event, id: string) => {
    try {
      const data = customerStats(id);
      if (!data) return { success: false, error: "Customer not found" };
      return { success: true, data };
    } catch (error) {
      console.error("[customers:stats]", error);
      return { success: false, error: "Failed to load customer stats" };
    }
  });

  ipcMain.handle("customers:create", async (_event, input: unknown) => {
    try {
      const parsed = customerCreateSchema.parse(input);
      const data = createCustomer(parsed);
      return { success: true, data };
    } catch (error) {
      console.error("[customers:create]", error);
      return { success: false, error: errorMessage(error, "Failed to create customer") };
    }
  });

  ipcMain.handle("customers:update", async (_event, id: string, input: unknown) => {
    try {
      const parsed = customerUpdateSchema.parse(input);
      const data = updateCustomer(id, parsed);
      if (!data) return { success: false, error: "Customer not found" };
      return { success: true, data };
    } catch (error) {
      console.error("[customers:update]", error);
      return { success: false, error: errorMessage(error, "Failed to update customer") };
    }
  });

  ipcMain.handle("customers:delete", async (_event, id: string) => {
    try {
      const success = deleteCustomer(id);
      if (!success) return { success: false, error: "Customer not found" };
      return { success: true };
    } catch (error) {
      console.error("[customers:delete]", error);
      return { success: false, error: "Failed to delete customer" };
    }
  });
}