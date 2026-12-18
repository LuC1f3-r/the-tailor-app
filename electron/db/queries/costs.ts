import { db } from "../index.js";
import { randomUUID } from "crypto";
import type { CostLine, GarmentCostDefault } from "../../../shared/types/index.js";
import { STARTER_COSTS } from "../../../shared/data/starterCosts.js";

const now = () => Date.now();

export function listCostDefaults(): GarmentCostDefault[] {
  return db
    .prepare("SELECT * FROM garment_cost_defaults ORDER BY template_id, sort_order")
    .all() as GarmentCostDefault[];
}

export function getCostDefaultLines(templateId: string): CostLine[] {
  return db
    .prepare(
      "SELECT category, label, amount FROM garment_cost_defaults WHERE template_id = ? ORDER BY sort_order"
    )
    .all(templateId) as CostLine[];
}

export function setCostDefaults(templateId: string, lines: CostLine[]): GarmentCostDefault[] | undefined {
  const exists = db.prepare("SELECT 1 FROM garment_templates WHERE id = ?").get(templateId);
  if (!exists) return undefined;

  const timestamp = now();
  const tx = db.transaction(() => {
    db.prepare("DELETE FROM garment_cost_defaults WHERE template_id = ?").run(templateId);
    const insert = db.prepare(
      `INSERT INTO garment_cost_defaults (id, template_id, category, label, amount, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    lines.forEach((line, i) => {
      insert.run(randomUUID(), templateId, line.category, line.label, line.amount, i, timestamp, timestamp);
    });
  });
  tx();

  return db
    .prepare("SELECT * FROM garment_cost_defaults WHERE template_id = ? ORDER BY sort_order")
    .all(templateId) as GarmentCostDefault[];
}

// Runs once per database (a settings flag records it), so a shop that clears a garment's
// defaults doesn't get them back on the next launch.
export function seedCostDefaults(): void {
  const done = db.prepare("SELECT value FROM settings WHERE key = 'cost_defaults_seeded'").get();
  if (done) return;

  const findTemplate = db.prepare("SELECT id FROM garment_templates WHERE name = ? AND is_builtin = 1");
  const tx = db.transaction(() => {
    for (const [name, lines] of Object.entries(STARTER_COSTS)) {
      const template = findTemplate.get(name) as { id: string } | undefined;
      if (template && getCostDefaultLines(template.id).length === 0) setCostDefaults(template.id, lines);
    }
    db.prepare("INSERT INTO settings (key, value) VALUES ('cost_defaults_seeded', '1')").run();
  });
  tx();
}
