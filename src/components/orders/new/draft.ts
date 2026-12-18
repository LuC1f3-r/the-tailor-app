import { chargesTotal, emptyItemDetails, type ItemDetailsValue } from "@/lib/itemDetails";
import { perPieceCost } from "@/lib/costs";
import type { CostLine } from "@/types";

// One outfit being booked in the New Order flow.
export interface DraftItem {
  key: string;
  template_id: string;
  measurement_id: string;
  description: string;
  qty: number;
  unit_price: number;
  // Making cost lines (per piece). Prefilled from the garment's defaults until edited by hand.
  costs: CostLine[];
  costsEdited: boolean;
  details: ItemDetailsValue;
}

export type WizardStep = 1 | 2 | 3 | 4;

export const STEP_LABEL: Record<WizardStep, string> = {
  1: "Customer",
  2: "Outfits",
  3: "Details",
  4: "Summary",
};

let itemKeySeq = 0;

export function newDraftItem(template_id: string, description: string, costs: CostLine[], measurement_id = ""): DraftItem {
  itemKeySeq += 1;
  return {
    key: `item-${itemKeySeq}`,
    template_id,
    measurement_id,
    description,
    qty: 1,
    unit_price: 0,
    costs,
    costsEdited: false,
    details: emptyItemDetails(),
  };
}

// What the customer pays for the outfit: qty × price + extra charges.
export function itemAmount(it: DraftItem): number {
  return it.qty * it.unit_price + chargesTotal(it.details.charges);
}

export function itemMakingCost(it: DraftItem): number {
  return it.qty * perPieceCost(it.costs);
}
