import type { CostCategory, CostLine, GarmentCostDefault } from "@/types";

export const COST_CATEGORY_LABEL: Record<CostCategory, string> = {
  labour: "Labour",
  fabric: "Fabric",
  material: "Material",
  other: "Other",
};

export function perPieceCost(lines: CostLine[]): number {
  return lines.reduce((sum, l) => sum + (Number.isFinite(l.amount) ? l.amount : 0), 0);
}

// Margin as a whole-number percentage of the selling price; null when there's no price to divide by.
export function marginPercent(amount: number, makingCost: number): number | null {
  if (amount <= 0) return null;
  return Math.round(((amount - makingCost) / amount) * 100);
}

export function defaultLinesFor(defaults: GarmentCostDefault[] | undefined, templateId: string): CostLine[] {
  return (defaults ?? [])
    .filter((d) => d.template_id === templateId)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(({ category, label, amount }) => ({ category, label, amount }));
}

// Drops half-filled rows before saving (the editor allows a blank row while typing).
export function cleanCostLines(lines: CostLine[]): CostLine[] {
  return lines
    .map((l) => ({ ...l, label: l.label.trim(), amount: Number.isFinite(l.amount) ? l.amount : 0 }))
    .filter((l) => l.label.length > 0);
}
