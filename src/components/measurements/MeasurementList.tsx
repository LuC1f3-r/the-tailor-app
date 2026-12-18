import { OutfitIcon } from "@/components/orders/OutfitIcon";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Eye, Edit, Copy, Trash2, Camera } from "lucide-react";
import { CATEGORY_LABELS } from "./TemplateList";
import { formatDate } from "@/lib/formatting";
import type { MeasurementWithTemplate } from "@/types";

interface MeasurementListProps {
  measurements: MeasurementWithTemplate[];
  onView: (id: string) => void;
  onEdit: (id: string) => void;
  onReuse: (id: string) => void;
  onDelete: (measurement: MeasurementWithTemplate) => void;
}

export function MeasurementList({
  measurements,
  onView,
  onEdit,
  onReuse,
  onDelete,
}: MeasurementListProps) {
  return (
    <ul className="space-y-3">
      {measurements.map((measurement) => (
        <li
          key={measurement.id}
          className="rounded-lg border border-border bg-surface p-4 flex items-center justify-between gap-4 flex-wrap"
        >
          <div className="flex items-start gap-3 min-w-0">
            <OutfitIcon name={measurement.template_name} className="w-5 h-5 text-text-muted shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-text-primary font-medium text-sm truncate">
                  {measurement.name}
                </span>
                <Badge variant="secondary">{CATEGORY_LABELS[measurement.template_category]}</Badge>
              </div>
              <p className="text-text-secondary text-xs mt-0.5">
                {measurement.template_name} · {measurement.value_count} fields ·{" "}
                {formatDate(measurement.created_at)}
                {measurement.has_photo && (
                  <span className="inline-flex items-center gap-1 ml-1">
                    · <Camera className="w-3 h-3" aria-hidden="true" /> slip photo
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={() => onView(measurement.id)}>
              <Eye className="w-4 h-4" />
              View
            </Button>
            <Button variant="ghost" size="sm" onClick={() => onReuse(measurement.id)}>
              <Copy className="w-4 h-4" />
              Reuse
            </Button>
            <Button variant="ghost" size="sm" onClick={() => onEdit(measurement.id)}>
              <Edit className="w-4 h-4" />
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-error hover:text-error"
              onClick={() => onDelete(measurement)}
            >
              <Trash2 className="w-4 h-4" />
              Delete
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
