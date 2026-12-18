import { ipcMain } from "electron";
import { ZodError } from "zod";
import {
  listOrders,
  orderTabCounts,
  getOrderWithDetails,
  createOrder,
  updateOrder,
  updateOrderStatus,
  confirmOrder,
  deleteOrder,
  createOrderItem,
  updateOrderItem,
  updateOrderItemStatus,
  deleteOrderItem,
  listPaymentsByOrder,
  listPaymentsByCustomer,
  createPayment,
  deletePayment,
  type OrderListParams,
} from "../db/queries/orders.js";
import {
  orderCreateSchema,
  orderUpdateSchema,
  orderItemCreateSchema,
  orderItemUpdateSchema,
  orderStatusSchema,
  itemStatusSchema,
} from "../../shared/schemas/order.js";
import { paymentCreateSchema } from "../../shared/schemas/payment.js";

// Turn validation / constraint failures into messages the UI can show; everything else stays generic.
function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ZodError) return error.issues[0]?.message ?? fallback;
  if (error instanceof Error && error.message.includes("FOREIGN KEY constraint failed")) {
    return "Linked customer, garment or measurement no longer exists";
  }
  return fallback;
}

export function registerOrderHandlers() {
  // Orders
  ipcMain.handle("orders:list", async (_event, params: OrderListParams) => {
    try {
      return { success: true, data: listOrders(params) };
    } catch (error) {
      console.error("[orders:list]", error);
      return { success: false, error: "Failed to list orders" };
    }
  });

  ipcMain.handle("orders:tabCounts", async (_event, params: { search?: string; customerId?: string }) => {
    try {
      return { success: true, data: orderTabCounts(params ?? {}) };
    } catch (error) {
      console.error("[orders:tabCounts]", error);
      return { success: false, error: "Failed to count orders" };
    }
  });

  ipcMain.handle("orders:get", async (_event, id: string) => {
    try {
      const data = getOrderWithDetails(id);
      if (!data) return { success: false, error: "Order not found" };
      return { success: true, data };
    } catch (error) {
      console.error("[orders:get]", error);
      return { success: false, error: "Failed to get order" };
    }
  });

  ipcMain.handle("orders:create", async (_event, input: unknown) => {
    try {
      const parsed = orderCreateSchema.parse(input);
      return { success: true, data: createOrder(parsed) };
    } catch (error) {
      console.error("[orders:create]", error);
      return { success: false, error: errorMessage(error, "Failed to create order") };
    }
  });

  ipcMain.handle("orders:confirm", async (_event, id: string) => {
    try {
      const data = confirmOrder(id);
      if (!data) return { success: false, error: "Order not found" };
      return { success: true, data };
    } catch (error) {
      console.error("[orders:confirm]", error);
      return { success: false, error: "Failed to confirm order" };
    }
  });

  ipcMain.handle("orders:update", async (_event, id: string, input: unknown) => {
    try {
      const parsed = orderUpdateSchema.parse(input);
      const data = updateOrder(id, parsed);
      if (!data) return { success: false, error: "Order not found" };
      return { success: true, data };
    } catch (error) {
      console.error("[orders:update]", error);
      return { success: false, error: errorMessage(error, "Failed to update order") };
    }
  });

  ipcMain.handle("orders:updateStatus", async (_event, id: string, status: unknown) => {
    try {
      const data = updateOrderStatus(id, orderStatusSchema.parse(status));
      if (!data) return { success: false, error: "Order not found" };
      return { success: true, data };
    } catch (error) {
      console.error("[orders:updateStatus]", error);
      return { success: false, error: errorMessage(error, "Failed to update order status") };
    }
  });

  ipcMain.handle("orders:delete", async (_event, id: string) => {
    try {
      if (!deleteOrder(id)) return { success: false, error: "Order not found" };
      return { success: true };
    } catch (error) {
      console.error("[orders:delete]", error);
      return { success: false, error: "Failed to delete order" };
    }
  });

  // Order items
  ipcMain.handle("orderItems:create", async (_event, input: unknown) => {
    try {
      const data = createOrderItem(orderItemCreateSchema.parse(input));
      if (!data) return { success: false, error: "Order not found" };
      return { success: true, data };
    } catch (error) {
      console.error("[orderItems:create]", error);
      return { success: false, error: errorMessage(error, "Failed to add item") };
    }
  });

  ipcMain.handle("orderItems:update", async (_event, id: string, input: unknown) => {
    try {
      const data = updateOrderItem(id, orderItemUpdateSchema.parse(input));
      if (!data) return { success: false, error: "Item not found" };
      return { success: true, data };
    } catch (error) {
      console.error("[orderItems:update]", error);
      return { success: false, error: errorMessage(error, "Failed to update item") };
    }
  });

  ipcMain.handle("orderItems:updateStatus", async (_event, id: string, status: unknown) => {
    try {
      const data = updateOrderItemStatus(id, itemStatusSchema.parse(status));
      if (!data) return { success: false, error: "Item not found" };
      return { success: true, data };
    } catch (error) {
      console.error("[orderItems:updateStatus]", error);
      return { success: false, error: errorMessage(error, "Failed to update item status") };
    }
  });

  ipcMain.handle("orderItems:delete", async (_event, id: string) => {
    try {
      if (!deleteOrderItem(id)) return { success: false, error: "Item not found" };
      return { success: true };
    } catch (error) {
      console.error("[orderItems:delete]", error);
      return { success: false, error: "Failed to remove item" };
    }
  });

  // Payments
  ipcMain.handle("payments:listByOrder", async (_event, orderId: string) => {
    try {
      return { success: true, data: listPaymentsByOrder(orderId) };
    } catch (error) {
      console.error("[payments:listByOrder]", error);
      return { success: false, error: "Failed to list payments" };
    }
  });

  ipcMain.handle("payments:listByCustomer", async (_event, customerId: string) => {
    try {
      return { success: true, data: listPaymentsByCustomer(customerId) };
    } catch (error) {
      console.error("[payments:listByCustomer]", error);
      return { success: false, error: "Failed to list payments" };
    }
  });

  ipcMain.handle("payments:create", async (_event, input: unknown) => {
    try {
      const data = createPayment(paymentCreateSchema.parse(input));
      if (!data) return { success: false, error: "Order not found" };
      return { success: true, data };
    } catch (error) {
      console.error("[payments:create]", error);
      return { success: false, error: errorMessage(error, "Failed to record payment") };
    }
  });

  ipcMain.handle("payments:delete", async (_event, id: string) => {
    try {
      if (!deletePayment(id)) return { success: false, error: "Payment not found" };
      return { success: true };
    } catch (error) {
      console.error("[payments:delete]", error);
      return { success: false, error: "Failed to delete payment" };
    }
  });
}
