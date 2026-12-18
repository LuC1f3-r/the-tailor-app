// Darzee splits two-piece outfits (Men's Suit, Kurta Pajama, Safari Suit…) into Top and Bottom.
// Our templates list the top fields first, then the bottom ones named after the lower garment
// ("Pajama Length", "Trouser Waist", "Salwar Hip", "Bottom Length"). The Bottom section starts at
// the first such field; every field after it (e.g. a plain "Thigh") belongs to the bottom too.
// A lone "Bottom" or "Bottom / Cuff" is a trouser's hem, not a section, so "bottom" must lead a name.
const BOTTOM_PREFIX = /^((pajama|pyjama|trouser|salwar|pant|churidar|dhoti)\b|bottom\s+[a-z])/i;

export interface MeasurementSection<F> {
  key: "all" | "top" | "bottom";
  label: string | null;
  fields: F[];
}

export function measurementSections<F extends { label: string }>(fields: F[]): MeasurementSection<F>[] {
  const start = fields.findIndex((f) => BOTTOM_PREFIX.test(f.label.trim()));
  if (start <= 0) return [{ key: "all", label: null, fields }];
  return [
    { key: "top", label: "Top", fields: fields.slice(0, start) },
    { key: "bottom", label: "Bottom", fields: fields.slice(start) },
  ];
}
