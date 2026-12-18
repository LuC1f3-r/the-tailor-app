import { useState } from "react";
import { Pencil, Check } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CostLinesEditor } from "./CostLinesEditor";
import { InternalTag } from "./InternalTag";
import { useTemplates } from "@/hooks/useTemplates";
import { useCostDefaults, useSetCostDefaults } from "@/hooks/useCostDefaults";
import { cleanCostLines, defaultLinesFor, perPieceCost } from "@/lib/costs";
import { formatCurrency } from "@/lib/formatting";
import type { CostLine } from "@/types";

// Settings → Making Costs: the default cost to make one piece of each garment.
// New order items copy these lines; each order can still change them.
export function CostDefaultsSection() {
  const { data: templates } = useTemplates();
  const { data: defaults } = useCostDefaults();
  const setDefaults = useSetCostDefaults();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<CostLine[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const startEdit = (templateId: string) => {
    setEditingId(templateId);
    setDraft(defaultLinesFor(defaults, templateId));
    setError(null);
    setSavedId(null);
  };

  const save = async () => {
    if (!editingId) return;
    try {
      await setDefaults.mutateAsync({ templateId: editingId, lines: cleanCostLines(draft) });
      setSavedId(editingId);
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <CardTitle>Making Costs</CardTitle>
          <InternalTag />
        </div>
        <p className="text-text-secondary text-sm">
          What it costs you to make one piece: karigar, cutting, buttons, lining and so on. New orders
          start with these costs and you can change them on any order. Customers never see them.
        </p>
      </CardHeader>
      <CardContent>
        <div className="divide-y divide-border rounded-lg border border-border">
          {templates?.map((t) => {
            const lines = defaultLinesFor(defaults, t.id);
            const isEditing = editingId === t.id;
            return (
              <div key={t.id} data-testid={`cost-default-${t.id}`} className="p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-text-primary text-sm font-medium">{t.name}</p>
                    <p className="text-text-muted text-xs truncate">
                      {lines.length > 0 ? lines.map((l) => l.label).join(", ") : "No costs set"}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {savedId === t.id && (
                      <span className="text-success text-xs inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Saved
                      </span>
                    )}
                    <span className="text-text-primary text-sm font-medium">
                      {formatCurrency(perPieceCost(lines))}
                      <span className="text-text-muted font-normal"> / piece</span>
                    </span>
                    {!isEditing && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit making cost for ${t.name}`}
                        onClick={() => startEdit(t.id)}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>

                {isEditing && (
                  <div className="mt-3 p-3 rounded-lg bg-surface-secondary space-y-3">
                    <CostLinesEditor lines={draft} onChange={setDraft} labelPrefix={`${t.name} cost`} />
                    {error && <p className="text-error text-sm">{error}</p>}
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="secondary" size="sm" onClick={() => setEditingId(null)}>
                        Cancel
                      </Button>
                      <Button type="button" size="sm" onClick={save} disabled={setDefaults.isPending}>
                        {setDefaults.isPending ? "Saving..." : "Save"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
