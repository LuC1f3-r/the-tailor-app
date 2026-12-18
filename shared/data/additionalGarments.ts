import type { GarmentCategory } from "../types/index.js";

// Darzee outfits missing from the first built-in list. Seeded by name on every launch, so
// existing databases pick them up; a shop's own garment with the same name is left alone.
export const ADDITIONAL_GARMENTS: Array<{ name: string; category: GarmentCategory; fields: string[] }> = [
  {
    name: "Indo Western",
    category: "men",
    fields: ["Length", "Shoulder", "Chest", "Waist", "Hip", "Sleeve Length", "Sleeve Opening", "Neck", "Front"],
  },
  {
    name: "T-Shirt",
    category: "unisex",
    fields: ["Length", "Shoulder", "Chest", "Waist", "Sleeve Length", "Sleeve Opening", "Neck"],
  },
  {
    name: "Co-ord Set",
    category: "unisex",
    fields: [
      "Top Length",
      "Shoulder",
      "Chest",
      "Waist",
      "Sleeve Length",
      "Neck",
      "Bottom Length",
      "Bottom Waist",
      "Bottom Hip",
      "Thigh",
      "Bottom Opening",
    ],
  },
  {
    name: "Bandi",
    category: "men",
    fields: ["Length", "Shoulder", "Chest", "Waist", "Neck"],
  },
  {
    name: "Pajama",
    category: "men",
    fields: ["Length", "Waist", "Hip", "Thigh", "Knee", "Bottom"],
  },
];
