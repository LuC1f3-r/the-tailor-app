import { ipcMain } from "electron";
import { db, generateId, now } from "../db/index.js";
import { setCostDefaults } from "../db/queries/costs.js";
import { ADDITIONAL_GARMENTS } from "../../shared/data/additionalGarments.js";
import { STARTER_COSTS } from "../../shared/data/starterCosts.js";

export function registerTemplateHandlers() {
  // List all templates
  ipcMain.handle("templates:list", async () => {
    try {
      const templates = db
        .prepare(
          `SELECT t.*, (
             SELECT COUNT(*) FROM measurement_fields f WHERE f.template_id = t.id
           ) AS field_count
           FROM garment_templates t
           ORDER BY t.category, t.name`
        )
        .all() as Array<{
        id: string;
        name: string;
        category: string;
        is_builtin: number;
        created_at: number;
        updated_at: number;
        field_count: number;
      }>;
      return { success: true, data: templates };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // Get single template with fields
  ipcMain.handle("templates:get", async (_event, id: string) => {
    try {
      const template = db
        .prepare("SELECT * FROM garment_templates WHERE id = ?")
        .get(id) as
        | {
            id: string;
            name: string;
            category: string;
            is_builtin: number;
            created_at: number;
            updated_at: number;
          }
        | undefined;
      if (!template) return { success: false, error: "Template not found" };

      const fields = db
        .prepare("SELECT * FROM measurement_fields WHERE template_id = ? ORDER BY sort_order")
        .all(id) as Array<{
        id: string;
        template_id: string;
        label: string;
        unit: string;
        sort_order: number;
        created_at: number;
      }>;

      return { success: true, data: { ...template, fields } };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // Get fields for a template
  ipcMain.handle("templates:getFields", async (_event, templateId: string) => {
    try {
      const fields = db
        .prepare("SELECT * FROM measurement_fields WHERE template_id = ? ORDER BY sort_order")
        .all(templateId) as Array<{
        id: string;
        template_id: string;
        label: string;
        unit: string;
        sort_order: number;
        created_at: number;
      }>;
      return { success: true, data: fields };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // Create custom template
  ipcMain.handle("templates:create", async (_event, input: { name: string; category: string; fields: Array<{ label: string; unit: string; sort_order: number }> }) => {
    try {
      const id = generateId();
      const timestamp = now();

      const stmt = db.prepare(
        "INSERT INTO garment_templates (id, name, category, is_builtin, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)"
      );
      stmt.run(id, input.name, input.category, timestamp, timestamp);

      const fieldStmt = db.prepare(
        "INSERT INTO measurement_fields (id, template_id, label, unit, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)"
      );
      for (const field of input.fields) {
        fieldStmt.run(generateId(), id, field.label, field.unit, field.sort_order, timestamp);
      }

      return { success: true, data: { id, name: input.name, category: input.category, is_builtin: 0, created_at: timestamp, updated_at: timestamp } };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // Update template (name, category, fields)
  ipcMain.handle("templates:update", async (_event, id: string, input: { name?: string; category?: string; fields?: Array<{ id?: string; label: string; unit: string; sort_order: number }> }) => {
    try {
      const template = db.prepare("SELECT * FROM garment_templates WHERE id = ?").get(id);
      if (!template) return { success: false, error: "Template not found" };
      if ((template as any).is_builtin) return { success: false, error: "Cannot modify built-in templates" };

      const timestamp = now();

      if (input.name || input.category) {
        const updates: string[] = [];
        const params: any[] = [];
        if (input.name) {
          updates.push("name = ?");
          params.push(input.name);
        }
        if (input.category) {
          updates.push("category = ?");
          params.push(input.category);
        }
        updates.push("updated_at = ?");
        params.push(timestamp);
        params.push(id);
        db.prepare(`UPDATE garment_templates SET ${updates.join(", ")} WHERE id = ?`).run(...params);
      }

      if (input.fields) {
        // Delete existing fields
        db.prepare("DELETE FROM measurement_fields WHERE template_id = ?").run(id);
        // Insert new fields
        const fieldStmt = db.prepare(
          "INSERT INTO measurement_fields (id, template_id, label, unit, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)"
        );
        for (const field of input.fields) {
          fieldStmt.run(generateId(), id, field.label, field.unit, field.sort_order, timestamp);
        }
      }

      const updated = db.prepare("SELECT * FROM garment_templates WHERE id = ?").get(id);
      return { success: true, data: updated };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // Delete custom template
  ipcMain.handle("templates:delete", async (_event, id: string) => {
    try {
      const template = db.prepare("SELECT * FROM garment_templates WHERE id = ?").get(id);
      if (!template) return { success: false, error: "Template not found" };
      if ((template as any).is_builtin) return { success: false, error: "Cannot delete built-in templates" };

      db.prepare("DELETE FROM garment_templates WHERE id = ?").run(id);
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });
}

// Seed built-in templates with measurement fields
export function seedBuiltinTemplates() {
  const existing = db.prepare("SELECT COUNT(*) as count FROM garment_templates WHERE is_builtin = 1").get() as { count: number };
  if (existing.count > 0) return; // Already seeded

  const timestamp = now();
  const insertTemplate = db.prepare(
    "INSERT INTO garment_templates (id, name, category, is_builtin, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)"
  );
  const insertField = db.prepare(
    "INSERT INTO measurement_fields (id, template_id, label, unit, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  );

  const templates = [
    // ==================== MEN ====================
    {
      id: generateId(),
      name: "Men's Shirt",
      category: "men" as const,
      fields: [
        "Length",
        "Shoulder",
        "Chest",
        "Waist",
        "Hip / Seat",
        "Sleeve Length",
        "Bicep / Cuff",
        "Neck / Collar",
        "Front Opening",
      ],
    },
    {
      id: generateId(),
      name: "Men's Pant / Trouser",
      category: "men" as const,
      fields: [
        "Length (Outseam)",
        "Waist",
        "Hip / Seat",
        "Thigh",
        "Knee",
        "Bottom / Cuff",
        "Inseam",
        "Rise",
      ],
    },
    {
      id: generateId(),
      name: "Kurta (Men)",
      category: "men" as const,
      fields: [
        "Length",
        "Shoulder",
        "Chest",
        "Waist",
        "Hip",
        "Sleeve Length",
        "Sleeve Opening",
        "Neck",
        "Front",
      ],
    },
    {
      id: generateId(),
      name: "Kurta Pajama (Men)",
      category: "men" as const,
      fields: [
        "Kurta Length",
        "Shoulder",
        "Chest",
        "Waist",
        "Hip",
        "Kurta Sleeve Length",
        "Sleeve Opening",
        "Neck",
        "Front",
        "Pajama Length",
        "Pajama Waist",
        "Pajama Hip",
        "Pajama Thigh",
        "Pajama Bottom",
      ],
    },
    {
      id: generateId(),
      name: "Sherwani",
      category: "men" as const,
      fields: [
        "Length",
        "Shoulder",
        "Chest",
        "Waist",
        "Hip",
        "Sleeve Length",
        "Sleeve Opening",
        "Neck",
        "Collar",
        "Trouser Length",
        "Trouser Waist",
        "Trouser Hip",
        "Trouser Thigh",
        "Trouser Bottom",
        "Trouser Inseam",
      ],
    },
    {
      id: generateId(),
      name: "Nehru Jacket / Waistcoat",
      category: "men" as const,
      fields: [
        "Length",
        "Shoulder",
        "Chest",
        "Waist",
        "Neck",
      ],
    },
    {
      id: generateId(),
      name: "Pathani Suit",
      category: "men" as const,
      fields: [
        "Kurta Length",
        "Shoulder",
        "Chest",
        "Waist",
        "Hip",
        "Kurta Sleeve Length",
        "Sleeve Opening",
        "Neck",
        "Front",
        "Salwar Length",
        "Salwar Waist",
        "Salwar Hip",
        "Salwar Thigh",
        "Salwar Bottom",
      ],
    },
    {
      id: generateId(),
      name: "Blazer / Coat",
      category: "men" as const,
      fields: [
        "Length",
        "Shoulder",
        "Chest",
        "Waist",
        "Hip",
        "Sleeve Length",
        "Back Length",
        "Lapel",
      ],
    },
    {
      id: generateId(),
      name: "Suit (2-Piece)",
      category: "men" as const,
      fields: [
        "Coat Length",
        "Shoulder",
        "Chest",
        "Waist",
        "Hip",
        "Coat Sleeve Length",
        "Back Length",
        "Trouser Length (Outseam)",
        "Trouser Waist",
        "Trouser Hip",
        "Trouser Thigh",
        "Trouser Knee",
        "Trouser Bottom",
        "Trouser Inseam",
      ],
    },
    {
      id: generateId(),
      name: "Suit (3-Piece, w/ Waistcoat)",
      category: "men" as const,
      fields: [
        "Coat Length",
        "Shoulder",
        "Chest",
        "Waist",
        "Hip",
        "Coat Sleeve Length",
        "Back Length",
        "Waistcoat Length (Front)",
        "Waistcoat Back Length",
        "Waistcoat Chest",
        "Waistcoat Waist",
        "Trouser Length (Outseam)",
        "Trouser Waist",
        "Trouser Hip",
        "Trouser Thigh",
        "Trouser Knee",
        "Trouser Bottom",
        "Trouser Inseam",
      ],
    },
    {
      id: generateId(),
      name: "Dhoti",
      category: "men" as const,
      fields: ["Waist", "Length"],
    },
    {
      id: generateId(),
      name: "Men's Night Suit / Pyjama",
      category: "men" as const,
      fields: [
        "Shirt Length",
        "Shoulder",
        "Chest",
        "Waist",
        "Hip",
        "Shirt Sleeve Length",
        "Neck",
        "Front",
        "Pajama Length",
        "Pajama Waist",
        "Pajama Hip",
        "Pajama Bottom",
      ],
    },
    {
      id: generateId(),
      name: "Safari Suit",
      category: "men" as const,
      fields: [
        "Jacket Length",
        "Shoulder",
        "Chest",
        "Waist",
        "Hip",
        "Sleeve Length",
        "Collar",
        "Trouser Length",
        "Trouser Waist",
        "Trouser Hip",
        "Trouser Thigh",
        "Trouser Bottom",
      ],
    },

    // ==================== KIDS ====================
    {
      id: generateId(),
      name: "Kids' Shirt",
      category: "kids" as const,
      fields: ["Length", "Shoulder", "Chest", "Waist", "Sleeve Length", "Neck / Collar"],
    },
    {
      id: generateId(),
      name: "Kids' Pant / Shorts",
      category: "kids" as const,
      fields: ["Length", "Waist", "Hip", "Thigh", "Bottom"],
    },
    {
      id: generateId(),
      name: "Kids' Kurta Pajama",
      category: "kids" as const,
      fields: ["Kurta Length", "Shoulder", "Chest", "Waist", "Sleeve Length", "Pajama Length", "Pajama Waist", "Pajama Bottom"],
    },
    {
      id: generateId(),
      name: "Kids' Dress / Frock",
      category: "kids" as const,
      fields: ["Length", "Shoulder", "Chest", "Waist", "Sleeve Length", "Neck"],
    },

    // ==================== UNISEX ====================
    {
      id: generateId(),
      name: "Wedding Suit",
      category: "unisex" as const,
      fields: [
        "Length",
        "Shoulder",
        "Chest",
        "Waist",
        "Hip",
        "Sleeve Length",
        "Neck",
        "Trouser Length",
        "Trouser Waist",
        "Trouser Hip",
        "Trouser Bottom",
      ],
    },
    {
      id: generateId(),
      name: "Apron",
      category: "unisex" as const,
      fields: ["Length", "Chest", "Waist", "Neck Strap", "Waist Strap"],
    },
  ];

  for (const t of templates) {
    insertTemplate.run(t.id, t.name, t.category, timestamp, timestamp);
    for (let i = 0; i < t.fields.length; i++) {
      insertField.run(generateId(), t.id, t.fields[i], "inches", i, timestamp);
    }
  }

  console.log(`Seeded ${templates.length} built-in garment templates with measurement fields.`);
}

// Adds the later built-ins (Indo Western, T-Shirt, ...) to databases seeded before they existed.
// Matched by name; new ones get their starter making costs straight away.
export function seedAdditionalGarments() {
  const exists = db.prepare("SELECT 1 FROM garment_templates WHERE name = ?");
  const insertTemplate = db.prepare(
    "INSERT INTO garment_templates (id, name, category, is_builtin, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)"
  );
  const insertField = db.prepare(
    "INSERT INTO measurement_fields (id, template_id, label, unit, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  );

  db.transaction(() => {
    const timestamp = now();
    for (const garment of ADDITIONAL_GARMENTS) {
      if (exists.get(garment.name)) continue;
      const id = generateId();
      insertTemplate.run(id, garment.name, garment.category, timestamp, timestamp);
      garment.fields.forEach((label, i) => insertField.run(generateId(), id, label, "inches", i, timestamp));
      const costs = STARTER_COSTS[garment.name];
      if (costs) setCostDefaults(id, costs);
    }
  })();
}
