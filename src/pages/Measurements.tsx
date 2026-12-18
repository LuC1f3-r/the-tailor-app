import { useMemo, useState } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { LoadingState } from "@/components/shared/LoadingState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Ruler } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  TemplateList,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
} from "@/components/measurements/TemplateList";
import { TemplateDialog } from "@/components/measurements/TemplateDialog";
import { TemplateDetailDialog } from "@/components/measurements/TemplateDetailDialog";
import { useTemplates, useDeleteTemplate } from "@/hooks/useTemplates";
import type { GarmentTemplate, GarmentCategory } from "@/types";

type CategoryFilter = "all" | GarmentCategory;

export function Measurements() {
  const { data: templates, isLoading } = useTemplates();
  const deleteTemplate = useDeleteTemplate();

  const [category, setCategory] = useState<CategoryFilter>("all");
  const [search, setSearch] = useState("");
  const [detailTemplate, setDetailTemplate] = useState<GarmentTemplate | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GarmentTemplate | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const counts = useMemo(() => {
    const base: Record<CategoryFilter, number> = { all: templates?.length ?? 0, men: 0, women: 0, kids: 0, unisex: 0 };
    for (const t of templates ?? []) base[t.category] += 1;
    return base;
  }, [templates]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (templates ?? []).filter(
      (t) =>
        (category === "all" || t.category === category) &&
        (term === "" || t.name.toLowerCase().includes(term))
    );
  }, [templates, category, search]);

  const filterTabs: CategoryFilter[] = ["all", ...CATEGORY_ORDER];
  const visibleTabs = filterTabs.filter((c) => c === "all" || counts[c] > 0);

  const openCreate = () => {
    setEditingId(null);
    setDialogOpen(true);
  };

  const openEdit = (template: GarmentTemplate) => {
    setDetailTemplate(null);
    setEditingId(template.id);
    setDialogOpen(true);
  };

  const openDelete = (template: GarmentTemplate) => {
    setDeleteError(null);
    setDeleteTarget(template);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteTemplate.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete template");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Measurement Templates"
        description="Manage garment templates and their measurement fields"
        action={
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" />
            Add Template
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1">
          {visibleTabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setCategory(tab)}
              className={cn(
                "px-3 py-1.5 rounded-md text-sm font-medium transition-colors",
                category === tab
                  ? "bg-accent-light text-accent-dark"
                  : "text-text-secondary hover:bg-surface-secondary hover:text-text-primary"
              )}
            >
              {tab === "all" ? "All" : CATEGORY_LABELS[tab]}
              <span className="ml-1.5 text-xs text-text-muted">{counts[tab]}</span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Search templates..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {isLoading ? (
        <LoadingState variant="card" />
      ) : (templates ?? []).length === 0 ? (
        <EmptyState
          icon={Ruler}
          title="No templates yet"
          description="Add a garment template to start recording measurements"
          action={
            <Button onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Add Template
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching templates"
          description="Try a different search term or category"
        />
      ) : (
        <TemplateList
          templates={filtered}
          onSelect={setDetailTemplate}
          onEdit={openEdit}
          onDelete={openDelete}
        />
      )}

      <TemplateDialog
        open={dialogOpen}
        templateId={editingId}
        onClose={() => {
          setDialogOpen(false);
          setEditingId(null);
        }}
      />

      <TemplateDetailDialog
        open={!!detailTemplate}
        template={detailTemplate}
        onClose={() => setDetailTemplate(null)}
        onEdit={openEdit}
      />

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50">
          <div className="bg-surface rounded-2xl p-6 w-full max-w-md mx-4">
            <h2 className="text-text-primary font-semibold text-lg mb-2">Delete Template</h2>
            <p className="text-text-secondary text-sm mb-6">
              Are you sure you want to delete &ldquo;{deleteTarget.name}&rdquo;? Its measurement
              fields will be removed. This action cannot be undone.
            </p>
            {deleteError && <p className="text-error text-sm mb-4">{deleteError}</p>}
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={confirmDelete} disabled={deleteTemplate.isPending}>
                {deleteTemplate.isPending ? "Deleting..." : "Delete"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
