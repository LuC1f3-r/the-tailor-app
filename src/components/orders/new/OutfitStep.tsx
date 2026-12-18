import { Card, CardContent } from "@/components/ui/card";
import { OutfitGrid } from "@/components/orders/OutfitGrid";
import type { GarmentTemplate } from "@/types";

interface OutfitStepProps {
  templates: GarmentTemplate[];
  selected: Set<string>;
  onToggle: (templateId: string) => void;
}

// Step 2: multi-select the outfits being booked (one item each; quantity is set in the next step).
export function OutfitStep({ templates, selected, onToggle }: OutfitStepProps) {
  return (
    <Card>
      <CardContent className="p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-text-primary font-medium">Select outfits</h3>
          <span className="text-text-secondary text-sm" data-testid="outfits-selected">
            {selected.size} selected
          </span>
        </div>
        <OutfitGrid
          templates={templates}
          isSelected={(t) => selected.has(t.id)}
          onPick={(t) => onToggle(t.id)}
          ariaLabel={(t) => `Outfit ${t.name}`}
        />
      </CardContent>
    </Card>
  );
}
