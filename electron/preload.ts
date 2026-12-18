import { contextBridge, ipcRenderer } from "electron";
import type { IPC_API } from "../shared/types/ipc.js";
import type {
  CustomerCreateInput,
  CustomerUpdateInput,
  TemplateCreateInput,
  TemplateUpdateInput,
  MeasurementCreateInput,
  MeasurementUpdateInput,
  OrderCreateInput,
  OrderUpdateInput,
  OrderItemCreateInput,
  OrderItemUpdateInput,
  PaymentCreateInput,
  OrderListParams,
} from "../shared/types/ipc.js";
import type { CostLine } from "../shared/types/index.js";
import type { OrderStatus, ItemStatus } from "../shared/types/index.js";

const api: IPC_API = {
  customers: {
    list: (params: { search?: string; page: number; pageSize: number }) => ipcRenderer.invoke("customers:list", params),
    get: (id: string) => ipcRenderer.invoke("customers:get", id),
    stats: (id: string) => ipcRenderer.invoke("customers:stats", id),
    create: (input: CustomerCreateInput) => ipcRenderer.invoke("customers:create", input),
    update: (id: string, input: CustomerUpdateInput) => ipcRenderer.invoke("customers:update", id, input),
    delete: (id: string) => ipcRenderer.invoke("customers:delete", id),
  },
  templates: {
    list: () => ipcRenderer.invoke("templates:list"),
    get: (id: string) => ipcRenderer.invoke("templates:get", id),
    create: (input: TemplateCreateInput) => ipcRenderer.invoke("templates:create", input),
    update: (id: string, input: TemplateUpdateInput) => ipcRenderer.invoke("templates:update", id, input),
    delete: (id: string) => ipcRenderer.invoke("templates:delete", id),
    getFields: (templateId: string) => ipcRenderer.invoke("templates:getFields", templateId),
  },
  measurements: {
    listByCustomer: (customerId: string) => ipcRenderer.invoke("measurements:listByCustomer", customerId),
    get: (id: string) => ipcRenderer.invoke("measurements:get", id),
    create: (input: MeasurementCreateInput) => ipcRenderer.invoke("measurements:create", input),
    update: (id: string, input: MeasurementUpdateInput) => ipcRenderer.invoke("measurements:update", id, input),
    delete: (id: string) => ipcRenderer.invoke("measurements:delete", id),
    getValues: (measurementId: string) => ipcRenderer.invoke("measurements:getValues", measurementId),
  },
  orders: {
    list: (params: OrderListParams) => ipcRenderer.invoke("orders:list", params),
    tabCounts: (params: { search?: string; customerId?: string }) => ipcRenderer.invoke("orders:tabCounts", params),
    get: (id: string) => ipcRenderer.invoke("orders:get", id),
    create: (input: OrderCreateInput) => ipcRenderer.invoke("orders:create", input),
    update: (id: string, input: OrderUpdateInput) => ipcRenderer.invoke("orders:update", id, input),
    updateStatus: (id: string, status: OrderStatus) => ipcRenderer.invoke("orders:updateStatus", id, status),
    confirm: (id: string) => ipcRenderer.invoke("orders:confirm", id),
    delete: (id: string) => ipcRenderer.invoke("orders:delete", id),
  },
  orderItems: {
    create: (input: OrderItemCreateInput) => ipcRenderer.invoke("orderItems:create", input),
    update: (id: string, input: OrderItemUpdateInput) => ipcRenderer.invoke("orderItems:update", id, input),
    delete: (id: string) => ipcRenderer.invoke("orderItems:delete", id),
    updateStatus: (id: string, status: ItemStatus) => ipcRenderer.invoke("orderItems:updateStatus", id, status),
  },
  dashboard: {
    summary: (month: string) => ipcRenderer.invoke("dashboard:summary", month),
  },
  costDefaults: {
    list: () => ipcRenderer.invoke("costDefaults:list"),
    set: (templateId: string, lines: CostLine[]) => ipcRenderer.invoke("costDefaults:set", templateId, lines),
  },
  payments: {
    listByOrder: (orderId: string) => ipcRenderer.invoke("payments:listByOrder", orderId),
    listByCustomer: (customerId: string) => ipcRenderer.invoke("payments:listByCustomer", customerId),
    create: (input: PaymentCreateInput) => ipcRenderer.invoke("payments:create", input),
    delete: (id: string) => ipcRenderer.invoke("payments:delete", id),
  },
  backup: {
    create: () => ipcRenderer.invoke("backup:create"),
    list: () => ipcRenderer.invoke("backup:list"),
    inspect: (path: string) => ipcRenderer.invoke("backup:inspect", path),
    restore: (path: string) => ipcRenderer.invoke("backup:restore", path),
    pickFile: () => ipcRenderer.invoke("backup:pickFile"),
    getFolder: () => ipcRenderer.invoke("backup:getFolder"),
    setFolder: (path: string) => ipcRenderer.invoke("backup:setFolder", path),
  },
  files: {
    savePdf: (fileName: string, bytes: Uint8Array) => ipcRenderer.invoke("files:savePdf", fileName, bytes),
  },
  settings: {
    getAll: () => ipcRenderer.invoke("settings:getAll"),
    set: (key: string, value: unknown) => ipcRenderer.invoke("settings:set", key, value),
  },
  dialog: {
    selectFolder: () => ipcRenderer.invoke("dialog:selectFolder"),
    saveFile: (options: Electron.SaveDialogOptions) => ipcRenderer.invoke("dialog:saveFile", options),
  },
};

contextBridge.exposeInMainWorld("api", api);

declare global {
  interface Window {
    api: typeof api;
  }
}