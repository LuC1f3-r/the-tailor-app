import { format } from "date-fns";
import type { ChargeLine, OrderItem, WorkType } from "@/types";
import type { OrderItemDetailsInput } from "@shared/types/ipc";

// Form state for Darzee's per-outfit fields. Dates are yyyy-MM-dd strings ("" = not set).
export interface ItemDetailsValue {
  work_type: WorkType;
  trial_date: string;
  delivery_date: string;
  is_priority: boolean;
  special_instructions: string;
  stitch_options: Record<string, string>;
  charges: ChargeLine[];
}

export const WORK_TYPE_LABEL: Record<WorkType, string> = {
  stitching: "Stitching",
  alteration: "Alteration",
};

export const SPECIAL_INSTRUCTIONS_MAX = 800;

export function emptyItemDetails(): ItemDetailsValue {
  return {
    work_type: "stitching",
    trial_date: "",
    delivery_date: "",
    is_priority: false,
    special_instructions: "",
    stitch_options: {},
    charges: [],
  };
}

function toDateInput(ts: number | null): string {
  return ts === null ? "" : format(new Date(ts), "yyyy-MM-dd");
}

// Local noon, so the stored day doesn't shift across time zones.
function fromDateInput(value: string): number | null {
  return value ? new Date(`${value}T12:00:00`).getTime() : null;
}

export function itemDetailsFromItem(item: OrderItem & { charges?: ChargeLine[] }): ItemDetailsValue {
  return {
    work_type: item.work_type,
    trial_date: toDateInput(item.trial_date),
    delivery_date: toDateInput(item.delivery_date),
    is_priority: item.is_priority,
    special_instructions: item.special_instructions ?? "",
    stitch_options: { ...item.stitch_options },
    charges: (item.charges ?? []).map(({ label, amount }) => ({ label, amount })),
  };
}

export function chargesTotal(lines: ChargeLine[]): number {
  return lines.reduce((sum, l) => sum + (Number.isFinite(l.amount) ? l.amount : 0), 0);
}

// Drops empty rows; a priced row with no name is kept as "Extra charge" rather than lost.
export function cleanChargeLines(lines: ChargeLine[]): ChargeLine[] {
  return lines
    .map((l) => ({ label: l.label.trim(), amount: Number.isFinite(l.amount) ? l.amount : 0 }))
    .filter((l) => l.label.length > 0 || l.amount > 0)
    .map((l) => ({ ...l, label: l.label || "Extra charge" }));
}

export function itemDetailsPayload(value: ItemDetailsValue): Required<OrderItemDetailsInput> {
  return {
    work_type: value.work_type,
    trial_date: fromDateInput(value.trial_date),
    delivery_date: fromDateInput(value.delivery_date),
    is_priority: value.is_priority,
    special_instructions: value.special_instructions.trim() || null,
    stitch_options: value.stitch_options,
    charges: cleanChargeLines(value.charges),
  };
}
