import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LoadingState } from "@/components/shared/LoadingState";
import { Edit, Copy, Ruler } from "lucide-react";
import { useState } from "react";
import { useMeasurement } from "@/hooks/useMeasurements";
import { measurementSections } from "@shared/measurementSections";
import { CATEGORY_LABELS } from "./TemplateList";
import { formatDate } from "@/lib/formatting";

interface MeasurementDetailDialogProps {
  open: boolean;
  measurementId: string | null;
  onClose: () => void;
  onEdit: (id: string) => void;
  onReuse: (id: string) => void;
}

export function MeasurementDetailDialog({
  open,
  measurementId,
  onClose,
  onEdit,
  onReuse,
}: MeasurementDetailDialogProps) {
  const { data: measurement, isLoading } = useMeasurement(open ? measurementId : null);
  const [photoLarge, setPhotoLarge] = useState(false);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50">
      <div role="dialog" aria-modal="true" aria-label="Measurement details" className="bg-surface rounded-2xl p-6 w-full max-w-lg mx-4 max-h-[90vh] overflow-auto">
        {isLoading || !measurement ? (
          <LoadingState variant="text" />
        ) : (
          <>
            <div className="flex items-start justify-between gap-3 mb-1">
              <h2 className="text-text-primary font-semibold text-lg">{measurement.name}</h2>
              <Badge variant="secondary">
                {CATEGORY_LABELS[measurement.template_category]}
              </Badge>
            </div>
            <p className="text-text-secondary text-sm mb-4">
              {measurement.template_name} · {measurement.values.length} fields ·{" "}
              {formatDate(measurement.created_at)}
            </p>

            {measurement.notes && (
              <p className="text-text-secondary text-sm bg-surface-secondary rounded-md px-3 py-2 mb-4">
                {measurement.notes}
              </p>
            )}

            {measurement.photo && (
              <button
                type="button"
                onClick={() => setPhotoLarge((v) => !v)}
                aria-label={photoLarge ? "Shrink slip photo" : "Enlarge slip photo"}
                className="block w-full mb-4 rounded-lg border border-border overflow-hidden bg-surface-secondary"
              >
                <img
                  src={measurement.photo}
                  alt="Measurement slip"
                  data-testid="measurement-photo"
                  className={`w-full object-contain ${photoLarge ? "" : "max-h-56"}`}
                />
              </button>
            )}

            {measurement.values.length === 0 ? (
              <p className="rounded-lg border border-border px-4 py-6 text-center text-text-muted text-sm flex items-center justify-center gap-2">
                <Ruler className="w-4 h-4" />
                {measurement.photo ? "Measurements are on the slip photo" : "No values recorded"}
              </p>
            ) : (
              <div className="space-y-3">
                {measurementSections(measurement.values).map((section) => (
                  <div key={section.key}>
                    {section.label && <p className="text-text-primary text-sm font-semibold mb-1.5">{section.label}</p>}
                    <ul className="divide-y divide-border rounded-lg border border-border">
                      {section.fields.map((v) => (
                        <li key={v.id} className="flex items-center justify-between px-4 py-2.5">
                          <span className="text-text-primary text-sm">{v.label}</span>
                          <span className="text-text-primary text-sm font-medium tabular-nums">
                            {v.value}
                            <span className="text-text-muted text-xs ml-1">{v.unit}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-6">
              <Button variant="outline" onClick={() => onReuse(measurement.id)}>
                <Copy className="w-4 h-4" />
                Reuse
              </Button>
              <Button variant="outline" onClick={() => onEdit(measurement.id)}>
                <Edit className="w-4 h-4" />
                Edit
              </Button>
              <Button variant="secondary" onClick={onClose}>
                Close
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
