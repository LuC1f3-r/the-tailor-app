import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { Camera, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/shared/LoadingState";
import { useTemplates, useTemplateFields } from "@/hooks/useTemplates";
import {
  useMeasurement,
  useCreateMeasurement,
  useUpdateMeasurement,
} from "@/hooks/useMeasurements";
import { CATEGORY_LABELS } from "./TemplateList";
import { imageFileToDataUrl } from "@/lib/photo";
import { measurementSections } from "@shared/measurementSections";
import type { MeasurementCreateInput, MeasurementUpdateInput } from "@/types";

type Mode = "create" | "edit" | "reuse";

interface MeasurementEntryDialogProps {
  open: boolean;
  customerId: string;
  mode: Mode;
  /** Required for edit (the target) and reuse (the source). */
  measurementId?: string | null;
  /** Create: the outfit picked from the grid (hides the template picker). */
  templateId?: string | null;
  /** Create: start from this saved measurement's values (the customer's latest for the outfit). */
  prefillFromId?: string | null;
  onClose: () => void;
}

export function MeasurementEntryDialog({
  open,
  customerId,
  mode,
  measurementId,
  templateId: fixedTemplateId,
  prefillFromId,
  onClose,
}: MeasurementEntryDialogProps) {
  const isCreate = mode === "create";
  const sourceId = isCreate ? prefillFromId ?? null : measurementId ?? null;
  const { data: templates } = useTemplates();
  const { data: source, isLoading: sourceLoading } = useMeasurement(open && sourceId ? sourceId : null);

  const [templateId, setTemplateId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  // undefined = unchanged (edit keeps the saved photo), null = none / removed.
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; values?: string; photo?: string; form?: string }>({});
  const fileRef = useRef<HTMLInputElement>(null);
  // The source is copied in once per opening, so a background refetch can't wipe typed values.
  const prefilledRef = useRef<string | null>(null);

  const activeTemplateId = isCreate ? fixedTemplateId ?? templateId : source?.template_id ?? null;
  const activeTemplate = templates?.find((t) => t.id === activeTemplateId);
  const { data: fields, isLoading: fieldsLoading } = useTemplateFields(
    open ? activeTemplateId : null
  );

  const createMeasurement = useCreateMeasurement();
  const updateMeasurement = useUpdateMeasurement();

  // Reset the form each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    prefilledRef.current = null;
    setErrors({});
    setValues({});
    setPhoto(isCreate ? null : undefined);
    if (isCreate) {
      setTemplateId(null);
      setNotes("");
    }
  }, [open, isCreate]);

  // New measurements get a dated name, e.g. "Men's Shirt · 28 Oct 2026".
  const activeTemplateName = activeTemplate?.name;
  useEffect(() => {
    if (!open || !isCreate) return;
    setName(activeTemplateName ? `${activeTemplateName} · ${format(new Date(), "d MMM yyyy")}` : "");
  }, [open, isCreate, activeTemplateName]);

  // Default to the first template when creating without a picked outfit.
  useEffect(() => {
    if (!open || !isCreate || fixedTemplateId || templateId || !templates?.length) return;
    setTemplateId(templates[0].id);
  }, [open, isCreate, fixedTemplateId, templateId, templates]);

  // Prefill from the source measurement: edit and reuse copy everything, a new one only the values.
  useEffect(() => {
    if (!open || !source || prefilledRef.current === source.id) return;
    prefilledRef.current = source.id;
    const next: Record<string, string> = {};
    for (const v of source.values) next[v.field_id] = String(v.value);
    setValues(next);
    if (isCreate) return;
    setTemplateId(source.template_id);
    setName(mode === "reuse" ? `${source.name} (copy)` : source.name);
    setNotes(source.notes ?? "");
    if (mode === "reuse") setPhoto(source.photo);
  }, [open, isCreate, mode, source]);

  if (!open) return null;

  const pending = createMeasurement.isPending || updateMeasurement.isPending;
  const loading = (!!sourceId && sourceLoading) || fieldsLoading;
  // What the slip preview shows: a new pick, else (when editing) the saved one.
  const shownPhoto = photo === undefined ? source?.photo ?? null : photo;

  const outfitName = activeTemplate?.name ?? source?.template_name ?? "";
  const title =
    mode === "edit"
      ? "Edit Measurement"
      : mode === "reuse"
        ? "New Measurement (copy)"
        : fixedTemplateId
          ? `${outfitName} measurements`
          : "Record Measurement";

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoBusy(true);
    try {
      setPhoto(await imageFileToDataUrl(file));
      setErrors((e) => ({ ...e, photo: undefined, values: undefined }));
    } catch (err) {
      setErrors((e) => ({ ...e, photo: err instanceof Error ? err.message : "Could not read that image" }));
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: typeof errors = {};
    if (!name.trim()) nextErrors.name = "Name is required";
    if (!activeTemplateId) nextErrors.form = "Select a garment template";

    const payloadValues = (fields ?? [])
      .filter((f) => values[f.id] !== undefined && values[f.id].trim() !== "")
      .map((f) => ({ field_id: f.id, value: Number(values[f.id]) }));

    if (payloadValues.some((v) => !Number.isFinite(v.value) || v.value < 0)) {
      nextErrors.values = "Measurements must be positive numbers";
    } else if (payloadValues.length === 0 && !shownPhoto) {
      // A photo of the paper slip is enough on its own (many shops write slips by hand).
      nextErrors.values = "Enter at least one measurement or add a photo of the slip";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});

    try {
      if (mode === "edit" && measurementId) {
        const input: MeasurementUpdateInput = {
          name: name.trim(),
          notes: notes.trim() || undefined,
          values: payloadValues,
          ...(photo !== undefined ? { photo } : {}),
        };
        await updateMeasurement.mutateAsync({ id: measurementId, input });
      } else {
        const input: MeasurementCreateInput = {
          customer_id: customerId,
          template_id: activeTemplateId as string,
          name: name.trim(),
          notes: notes.trim() || undefined,
          values: payloadValues,
          photo: shownPhoto,
        };
        await createMeasurement.mutateAsync(input);
      }
      onClose();
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : "Something went wrong" });
    }
  };

  const sections = measurementSections(fields ?? []);
  let number = 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50">
      <div role="dialog" aria-modal="true" aria-label={title} className="bg-surface rounded-2xl p-6 w-full max-w-3xl mx-4 max-h-[90vh] overflow-auto">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-text-primary font-semibold text-lg">{title}</h2>
            <p className="text-text-muted text-xs mt-0.5">
              In inches unless marked otherwise
              {isCreate && prefillFromId && source ? ` · started from “${source.name}”` : ""}
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="w-4 h-4" />
          </Button>
        </div>

        {loading ? (
          <LoadingState variant="text" />
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className={`grid grid-cols-1 gap-4 ${fixedTemplateId ? "" : "sm:grid-cols-2"}`}>
              {!fixedTemplateId && (
                <div>
                  <label className="block text-text-secondary text-sm font-medium mb-1.5">
                    Garment Template {isCreate ? "*" : ""}
                  </label>
                  <select
                    value={activeTemplateId ?? ""}
                    onChange={(e) => setTemplateId(e.target.value)}
                    disabled={!isCreate}
                    aria-label="Garment template"
                    className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:opacity-60"
                  >
                    {(templates ?? []).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} · {CATEGORY_LABELS[t.category]}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="measurement-name" className="block text-text-secondary text-sm font-medium mb-1.5">
                  Name *
                </label>
                <Input
                  id="measurement-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Blue cotton shirt"
                  className={errors.name ? "border-error focus-visible:ring-error" : ""}
                />
                {errors.name && <p className="text-error text-xs mt-1">{errors.name}</p>}
              </div>
            </div>

            <div className="space-y-4">
              {fields && fields.length > 0 ? (
                sections.map((section) => (
                  <fieldset key={section.key} data-testid={`measurement-section-${section.key}`}>
                    {section.label && (
                      <legend className="text-text-primary text-sm font-semibold mb-2">
                        {section.label} <span className="text-text-muted font-normal">· {section.fields.length} fields</span>
                      </legend>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-3">
                      {section.fields.map((field) => {
                        number += 1;
                        const label = `${number}. ${field.label}`;
                        return (
                          <div key={field.id} className="flex items-center gap-3 rounded-md border border-border px-3 py-2">
                            <label htmlFor={`mv-${field.id}`} className="flex-1 min-w-0 text-sm text-text-secondary">
                              {label}
                              {field.unit !== "inches" && field.unit !== "none" && (
                                <span className="text-text-muted ml-1">({field.unit})</span>
                              )}
                            </label>
                            <Input
                              id={`mv-${field.id}`}
                              type="number"
                              inputMode="decimal"
                              min={0}
                              step="0.25"
                              value={values[field.id] ?? ""}
                              onChange={(e) => setValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
                              placeholder="—"
                              className="w-24 shrink-0 text-right tabular-nums"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </fieldset>
                ))
              ) : (
                <p className="text-text-muted text-sm">This template has no measurement fields.</p>
              )}
              {errors.values && <p className="text-error text-xs" role="alert">{errors.values}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="measurement-notes" className="block text-text-secondary text-sm font-medium mb-1.5">
                  Notes
                </label>
                <textarea
                  id="measurement-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  placeholder="Fitting notes, fabric, preferences..."
                  className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
                />
              </div>
              <div>
                <span className="block text-text-secondary text-sm font-medium mb-1.5">Photo of the measurement slip</span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  aria-label="Measurement slip photo"
                  onChange={(e) => pickPhoto(e.target.files?.[0])}
                />
                {shownPhoto ? (
                  <div className="flex items-start gap-3">
                    <img src={shownPhoto} alt="Measurement slip" data-testid="measurement-photo-preview"
                      className="h-24 w-24 rounded-md border border-border object-cover" />
                    <div className="flex flex-col gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={photoBusy}>
                        Replace
                      </Button>
                      <Button type="button" variant="ghost" size="sm" className="text-error hover:text-error" onClick={() => setPhoto(null)}>
                        Remove photo
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} disabled={photoBusy}>
                    <Camera className="w-4 h-4" />
                    {photoBusy ? "Reading photo…" : "Add Photo"}
                  </Button>
                )}
                {errors.photo && <p className="text-error text-xs mt-1">{errors.photo}</p>}
              </div>
            </div>

            {errors.form && <p className="text-error text-sm" role="alert">{errors.form}</p>}

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending || photoBusy}>
                {pending ? "Saving..." : mode === "edit" ? "Save Changes" : "Save Measurement"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
