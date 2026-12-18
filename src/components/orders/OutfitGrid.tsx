import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { OutfitIcon } from "./OutfitIcon";
import type { GarmentCategory, GarmentTemplate } from "@/types";

const CATEGORY_ORDER: GarmentCategory[] = ["men", "women", "unisex", "kids"];
const CATEGORY_LABEL: Record<GarmentCategory, string> = { men: "Men", women: "Women", unisex: "Unisex", kids: "Kids" };

interface OutfitGridProps {
  templates: GarmentTemplate[];
  onPick: (template: GarmentTemplate) => void;
  ariaLabel: (template: GarmentTemplate) => string;
  // Multi-select (order wizard): cards become checkboxes. Omit for plain pick buttons.
  isSelected?: (template: GarmentTemplate) => boolean;
  // Small note under the name, e.g. "2 saved".
  note?: (template: GarmentTemplate) => ReactNode;
}

// Darzee's outfit picker: a card per garment, grouped Men / Women / Unisex / Kids.
export function OutfitGrid({ templates, onPick, ariaLabel, isSelected, note }: OutfitGridProps) {
  const multi = !!isSelected;
  return (
    <div className="space-y-5">
      {CATEGORY_ORDER.map((cat) => {
        const list = templates.filter((t) => t.category === cat);
        if (list.length === 0) return null;
        return (
          <div key={cat} className="space-y-2">
            <p className="text-text-muted text-xs font-semibold uppercase tracking-wide">{CATEGORY_LABEL[cat]}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-3">
              {list.map((t) => {
                const on = multi && isSelected(t);
                const extra = note?.(t);
                return (
                  <button
                    key={t.id}
                    type="button"
                    {...(multi ? { role: "checkbox", "aria-checked": on } : {})}
                    aria-label={ariaLabel(t)}
                    onClick={() => onPick(t)}
                    className={`relative flex flex-col items-center justify-center gap-2 rounded-lg border px-2 py-4 text-center transition-colors ${
                      on ? "border-accent bg-accent-muted" : "border-border hover:border-accent"
                    }`}
                  >
                    {multi && (
                      <span
                        className={`absolute left-2 top-2 flex h-4 w-4 items-center justify-center rounded border ${
                          on ? "border-accent bg-accent text-accent-foreground" : "border-border"
                        }`}
                      >
                        {on && <Check className="w-3 h-3" />}
                      </span>
                    )}
                    <OutfitIcon name={t.name} className={`w-9 h-9 ${on ? "text-accent" : "text-text-secondary"}`} />
                    <span className="text-sm text-text-primary leading-tight">{t.name}</span>
                    {extra && <span className="text-xs text-text-secondary">{extra}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
