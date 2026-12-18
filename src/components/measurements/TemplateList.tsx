import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { OutfitIcon } from "@/components/orders/OutfitIcon";
import { Button } from "@/components/ui/button";
import { Eye, Edit, Trash2 } from "lucide-react";
import type { GarmentTemplate, GarmentCategory } from "@/types";

export const CATEGORY_LABELS: Record<GarmentCategory, string> = {
  men: "Men",
  women: "Women",
  kids: "Kids",
  unisex: "Unisex",
};

export const CATEGORY_ORDER: GarmentCategory[] = ["men", "women", "kids", "unisex"];

interface TemplateListProps {
  templates: GarmentTemplate[];
  onSelect: (template: GarmentTemplate) => void;
  onEdit: (template: GarmentTemplate) => void;
  onDelete: (template: GarmentTemplate) => void;
}

export function TemplateList({ templates, onSelect, onEdit, onDelete }: TemplateListProps) {
  const grouped = CATEGORY_ORDER.map((category) => ({
    category,
    items: templates.filter((t) => t.category === category),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="space-y-8">
      {grouped.map(({ category, items }) => (
        <section key={category}>
          <div className="flex items-center gap-2 mb-3">
            <h2 className="text-text-primary font-semibold text-base">
              {CATEGORY_LABELS[category]}
            </h2>
            <Badge variant="secondary">{items.length}</Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((template) => (
              <Card
                key={template.id}
                className="hover:border-accent transition-colors cursor-pointer"
                onClick={() => onSelect(template)}
              >
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <OutfitIcon name={template.name} className="w-5 h-5 text-text-muted shrink-0" />
                      <span className="text-text-primary font-medium text-sm leading-snug">
                        {template.name}
                      </span>
                    </div>
                    {template.is_builtin ? (
                      <Badge variant="info" className="shrink-0">
                        Built-in
                      </Badge>
                    ) : (
                      <Badge variant="success" className="shrink-0">
                        Custom
                      </Badge>
                    )}
                  </div>

                  <p className="text-text-secondary text-xs mt-2">
                    {template.field_count ?? 0} measurement
                    {(template.field_count ?? 0) === 1 ? " field" : " fields"}
                  </p>

                  <div
                    className="flex items-center gap-1 mt-3 pt-3 border-t border-border"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button variant="ghost" size="sm" onClick={() => onSelect(template)}>
                      <Eye className="w-4 h-4" />
                      View
                    </Button>
                    {!template.is_builtin && (
                      <>
                        <Button variant="ghost" size="sm" onClick={() => onEdit(template)}>
                          <Edit className="w-4 h-4" />
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-error hover:text-error"
                          onClick={() => onDelete(template)}
                        >
                          <Trash2 className="w-4 h-4" />
                          Delete
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
