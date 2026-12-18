import { db } from "../index.js";
import { randomUUID } from "crypto";
import type {
  Measurement,
  MeasurementWithTemplate,
  MeasurementWithDetails,
  MeasurementValueWithField,
} from "../../../shared/types/index.js";
import type {
  MeasurementCreateInput,
  MeasurementUpdateInput,
} from "../../../shared/types/ipc.js";

const now = () => Date.now();

// The photo is a large data URL, so lists only say whether one exists.
const MEASUREMENT_COLUMNS =
  "m.id, m.customer_id, m.template_id, m.name, m.notes, m.created_at, m.updated_at, m.deleted_at";
const WITH_TEMPLATE = `${MEASUREMENT_COLUMNS}, t.name AS template_name, t.category AS template_category,
  (SELECT COUNT(*) FROM measurement_values v WHERE v.measurement_id = m.id) AS value_count,
  (m.photo IS NOT NULL) AS has_photo`;

type MeasurementRow = Omit<MeasurementWithTemplate, "has_photo"> & { has_photo: number };
const toListed = (r: MeasurementRow): MeasurementWithTemplate => ({ ...r, has_photo: !!r.has_photo });

export function listMeasurementsByCustomer(customerId: string): MeasurementWithTemplate[] {
  const rows = db
    .prepare(
      `SELECT ${WITH_TEMPLATE}
       FROM measurements m
       JOIN garment_templates t ON t.id = m.template_id
       WHERE m.customer_id = ? AND m.deleted_at IS NULL
       ORDER BY m.created_at DESC`
    )
    .all(customerId) as MeasurementRow[];
  return rows.map(toListed);
}

export function getMeasurement(id: string): Measurement | undefined {
  return db
    .prepare(`SELECT ${MEASUREMENT_COLUMNS} FROM measurements m WHERE m.id = ? AND m.deleted_at IS NULL`)
    .get(id) as Measurement | undefined;
}

export function getMeasurementValues(measurementId: string): MeasurementValueWithField[] {
  return db
    .prepare(
      `SELECT v.*, f.label, f.unit, f.sort_order
       FROM measurement_values v
       JOIN measurement_fields f ON f.id = v.field_id
       WHERE v.measurement_id = ?
       ORDER BY f.sort_order`
    )
    .all(measurementId) as MeasurementValueWithField[];
}

export function getMeasurementWithDetails(id: string): MeasurementWithDetails | undefined {
  const base = db
    .prepare(
      `SELECT ${WITH_TEMPLATE}, m.photo
       FROM measurements m
       JOIN garment_templates t ON t.id = m.template_id
       WHERE m.id = ? AND m.deleted_at IS NULL`
    )
    .get(id) as (MeasurementRow & { photo: string | null }) | undefined;

  if (!base) return undefined;
  return { ...toListed(base), photo: base.photo, values: getMeasurementValues(id) };
}

export function createMeasurement(input: MeasurementCreateInput): Measurement {
  const id = randomUUID();
  const timestamp = now();

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO measurements (id, customer_id, template_id, name, notes, photo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, input.customer_id, input.template_id, input.name, input.notes ?? null, input.photo ?? null, timestamp, timestamp);

    const insertValue = db.prepare(
      "INSERT INTO measurement_values (id, measurement_id, field_id, value) VALUES (?, ?, ?, ?)"
    );
    for (const v of input.values) {
      insertValue.run(randomUUID(), id, v.field_id, v.value);
    }
  });

  tx();

  const measurement = getMeasurement(id);
  if (!measurement) throw new Error("Failed to create measurement");
  return measurement;
}

export function updateMeasurement(id: string, input: MeasurementUpdateInput): Measurement | undefined {
  const existing = getMeasurement(id);
  if (!existing) return undefined;

  const timestamp = now();

  const tx = db.transaction(() => {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (input.name !== undefined) {
      fields.push("name = ?");
      values.push(input.name);
    }
    if (input.notes !== undefined) {
      fields.push("notes = ?");
      values.push(input.notes);
    }
    if (input.photo !== undefined) {
      fields.push("photo = ?");
      values.push(input.photo);
    }
    fields.push("updated_at = ?");
    values.push(timestamp);
    values.push(id);

    db.prepare(`UPDATE measurements SET ${fields.join(", ")} WHERE id = ?`).run(...values);

    if (input.values) {
      db.prepare("DELETE FROM measurement_values WHERE measurement_id = ?").run(id);
      const insertValue = db.prepare(
        "INSERT INTO measurement_values (id, measurement_id, field_id, value) VALUES (?, ?, ?, ?)"
      );
      for (const v of input.values) {
        insertValue.run(randomUUID(), id, v.field_id, v.value);
      }
    }
  });

  tx();

  return getMeasurement(id);
}

export function deleteMeasurement(id: string): boolean {
  const result = db
    .prepare("UPDATE measurements SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL")
    .run(now(), id);
  return result.changes > 0;
}
