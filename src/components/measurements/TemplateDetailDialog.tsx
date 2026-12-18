import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LoadingState } from "@/components/shared/LoadingState";
import { Edit } from "lucide-react";
import { useTemplateFields } from "@/hooks/useTemplates";
import { CATEGORY_LABELS } from "./TemplateList";
import type { GarmentTemplate } from "@/types";

interface TemplateDetailDialogProps {
  open: boolean;
  template: GarmentTemplate | null;
  onClose: () => void;
  onEdit: (template: GarmentTemplate) => void;
}

export function TemplateDetailDialog({ open, template, onClose, onEdit }: TemplateDetailDialogProps) {
  const { data: fields, isLoading } = useTemplateFields(open ? template?.id ?? null : null);

  if (!open || !template) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50">
      <div className="bg-surface rounded-2xl p-6 w-full max-w-md mx-4 max-h-[90vh] overflow-auto">
        <div className="flex items-start justify-between gap-3 mb-1">
          <h2 className="text-text-primary font-semibold text-lg">{template.name}</h2>
          {template.is_builtin ? (
            <Badge variant="info">Built-in</Badge>
          ) : (
            <Badge variant="success">Custom</Badge>
          )}
        </div>
        <p className="text-text-secondary text-sm mb-4">
          {CATEGORY_LABELS[template.category]} · {fields?.length ?? template.field_count ?? 0} fields
        </p>

        {isLoading ? (
          <LoadingState variant="text" />
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {(fields ?? []).map((field, index) => (
              <li key={field.id} className="flex items-center justify-between px-4 py-2.5">
                <span className="text-text-primary text-sm">
                  <span className="text-text-muted mr-2 text-xs">{index + 1}.</span>
                  {field.label}
                </span>
                <span className="text-text-secondary text-xs">{field.unit}</span>
              </li>
            ))}
            {(fields ?? []).length === 0 && (
              <li className="px-4 py-6 text-center text-text-muted text-sm">No fields</li>
            )}
          </ul>
        )}

        <div className="flex justify-end gap-3 pt-6">
          {!template.is_builtin && (
            <Button variant="outline" onClick={() => onEdit(template)}>
              <Edit className="w-4 h-4" />
              Edit
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
