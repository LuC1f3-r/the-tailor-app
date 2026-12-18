import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/shared/LoadingState";
import { Plus } from "lucide-react";
import { MeasurementFieldRow } from "./MeasurementFieldRow";
import { CATEGORY_LABELS } from "./TemplateList";
import { useCreateTemplate, useUpdateTemplate, useTemplate } from "@/hooks/useTemplates";
import type { GarmentCategory } from "@/types";

const SELECTABLE_CATEGORIES: GarmentCategory[] = ["men", "kids", "unisex"];

interface DraftField {
  key: string;
  label: string;
  unit: string;
}

interface TemplateDialogProps {
  open: boolean;
  /** When set, the dialog edits this template; otherwise it creates a new one. */
  templateId?: string | null;
  onClose: () => void;
}

let fieldKeySeq = 0;
function nextKey() {
  fieldKeySeq += 1;
  return `field-${fieldKeySeq}`;
}

export function TemplateDialog({ open, templateId, onClose }: TemplateDialogProps) {
  const isEdit = !!templateId;
  const createTemplate = useCreateTemplate();
  const updateTemplate = useUpdateTemplate();
  const { data: existing, isLoading } = useTemplate(open && templateId ? templateId : null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState<GarmentCategory>("men");
  const [fields, setFields] = useState<DraftField[]>([]);
  const [errors, setErrors] = useState<{ name?: string; fields?: string; form?: string }>({});

  // Populate the form whenever the dialog opens.
  useEffect(() => {
    if (!open) return;
    if (isEdit) {
      if (!existing) return; // wait for the template to load
      setName(existing.name);
      setCategory(existing.category);
      setFields(
        existing.fields.length
          ? existing.fields.map((f) => ({ key: nextKey(), label: f.label, unit: f.unit }))
          : [{ key: nextKey(), label: "", unit: "inches" }]
      );
    } else {
      setName("");
      setCategory("men");
      setFields([{ key: nextKey(), label: "", unit: "inches" }]);
    }
    setErrors({});
  }, [open, isEdit, existing]);

  if (!open) return null;

  const pending = createTemplate.isPending || updateTemplate.isPending;
  const loadingExisting = isEdit && isLoading;

  const updateField = (index: number, patch: { label?: string; unit?: string }) => {
    setFields((prev) => prev.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  };

  const removeField = (index: number) => {
    setFields((prev) => prev.filter((_, i) => i !== index));
  };

  const moveField = (index: number, direction: -1 | 1) => {
    setFields((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const addField = () => {
    setFields((prev) => [...prev, { key: nextKey(), label: "", unit: "inches" }]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: typeof errors = {};
    if (!name.trim()) nextErrors.name = "Template name is required";

    const cleaned = fields
      .map((f) => ({ label: f.label.trim(), unit: f.unit }))
      .filter((f) => f.label.length > 0);

    if (cleaned.length === 0) {
      nextErrors.fields = "Add at least one measurement field";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});

    const payloadFields = cleaned.map((f, i) => ({ label: f.label, unit: f.unit, sort_order: i }));

    try {
      if (isEdit && templateId) {
        await updateTemplate.mutateAsync({
          id: templateId,
          input: { name: name.trim(), category, fields: payloadFields },
        });
      } else {
        await createTemplate.mutateAsync({ name: name.trim(), category, fields: payloadFields });
      }
      onClose();
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : "Something went wrong" });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50">
      <div className="bg-surface rounded-2xl p-6 w-full max-w-lg mx-4 max-h-[90vh] overflow-auto">
        <h2 className="text-text-primary font-semibold text-lg mb-4">
          {isEdit ? "Edit Template" : "Add Template"}
        </h2>

        {loadingExisting ? (
          <LoadingState variant="text" />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-text-secondary text-sm font-medium mb-1.5">Name *</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Office Blazer"
                className={errors.name ? "border-error focus-visible:ring-error" : ""}
              />
              {errors.name && <p className="text-error text-xs mt-1">{errors.name}</p>}
            </div>

            <div>
              <label className="block text-text-secondary text-sm font-medium mb-1.5">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as GarmentCategory)}
                className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
              >
                {SELECTABLE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-text-secondary text-sm font-medium">
                  Measurement Fields *
                </label>
                <span className="text-text-muted text-xs">{fields.length} field(s)</span>
              </div>

              <div className="space-y-2">
                {fields.map((field, index) => (
                  <MeasurementFieldRow
                    key={field.key}
                    index={index}
                    label={field.label}
                    unit={field.unit}
                    canMoveUp={index > 0}
                    canMoveDown={index < fields.length - 1}
                    onChange={(patch) => updateField(index, patch)}
                    onRemove={() => removeField(index)}
                    onMoveUp={() => moveField(index, -1)}
                    onMoveDown={() => moveField(index, 1)}
                  />
                ))}
              </div>

              {errors.fields && <p className="text-error text-xs mt-2">{errors.fields}</p>}

              <Button type="button" variant="outline" size="sm" className="mt-3" onClick={addField}>
                <Plus className="w-4 h-4" />
                Add Field
              </Button>
            </div>

            {errors.form && <p className="text-error text-sm">{errors.form}</p>}

            <div className="flex justify-end gap-3 pt-4">
              <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Saving..." : isEdit ? "Save Changes" : "Add Template"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
