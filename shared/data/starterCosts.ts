import type { CostLine } from "../types/index.js";

// Starting estimates (₹ per piece) so costs aren't blank on day one. The shop edits them in
// Settings → Making Costs. No fabric lines: customers usually bring their own cloth.
export const STARTER_COSTS: Record<string, CostLine[]> = {
  "Men's Shirt": [
    { category: "labour", label: "Stitching (karigar)", amount: 150 },
    { category: "labour", label: "Cutting", amount: 30 },
    { category: "material", label: "Buttons & thread", amount: 20 },
    { category: "material", label: "Collar & cuff interlining", amount: 20 },
  ],
  "Men's Pant / Trouser": [
    { category: "labour", label: "Stitching (karigar)", amount: 180 },
    { category: "labour", label: "Cutting", amount: 30 },
    { category: "material", label: "Zip, hook & buttons", amount: 20 },
    { category: "material", label: "Pocket lining & waistband", amount: 30 },
  ],
  "Kurta (Men)": [
    { category: "labour", label: "Stitching (karigar)", amount: 200 },
    { category: "labour", label: "Cutting", amount: 30 },
    { category: "material", label: "Buttons & thread", amount: 20 },
  ],
  "Kurta Pajama (Men)": [
    { category: "labour", label: "Stitching (karigar)", amount: 300 },
    { category: "labour", label: "Cutting", amount: 50 },
    { category: "material", label: "Buttons, drawstring & thread", amount: 30 },
  ],
  "Pathani Suit": [
    { category: "labour", label: "Stitching (karigar)", amount: 350 },
    { category: "labour", label: "Cutting", amount: 50 },
    { category: "material", label: "Buttons & thread", amount: 30 },
  ],
  "Safari Suit": [
    { category: "labour", label: "Stitching (karigar)", amount: 600 },
    { category: "labour", label: "Cutting", amount: 80 },
    { category: "material", label: "Interlining", amount: 60 },
    { category: "material", label: "Buttons & thread", amount: 40 },
  ],
  "Nehru Jacket / Waistcoat": [
    { category: "labour", label: "Stitching (karigar)", amount: 450 },
    { category: "labour", label: "Cutting", amount: 60 },
    { category: "material", label: "Lining", amount: 150 },
    { category: "material", label: "Buttons", amount: 60 },
  ],
  "Blazer / Coat": [
    { category: "labour", label: "Stitching (karigar)", amount: 1200 },
    { category: "labour", label: "Cutting", amount: 150 },
    { category: "material", label: "Canvas & interlining", amount: 300 },
    { category: "material", label: "Lining", amount: 350 },
    { category: "material", label: "Buttons", amount: 80 },
  ],
  "Suit (2-Piece)": [
    { category: "labour", label: "Stitching (karigar)", amount: 1500 },
    { category: "labour", label: "Cutting", amount: 200 },
    { category: "material", label: "Canvas & interlining", amount: 300 },
    { category: "material", label: "Lining", amount: 400 },
    { category: "material", label: "Buttons, zip & trims", amount: 120 },
  ],
  "Suit (3-Piece, w/ Waistcoat)": [
    { category: "labour", label: "Stitching (karigar)", amount: 1900 },
    { category: "labour", label: "Cutting", amount: 250 },
    { category: "material", label: "Canvas & interlining", amount: 350 },
    { category: "material", label: "Lining", amount: 500 },
    { category: "material", label: "Buttons, zip & trims", amount: 150 },
  ],
  Sherwani: [
    { category: "labour", label: "Stitching (karigar)", amount: 1500 },
    { category: "labour", label: "Cutting", amount: 200 },
    { category: "material", label: "Lining", amount: 400 },
    { category: "material", label: "Buttons & trims", amount: 200 },
  ],
  "Indo Western": [
    { category: "labour", label: "Stitching (karigar)", amount: 1000 },
    { category: "labour", label: "Cutting", amount: 150 },
    { category: "material", label: "Lining", amount: 300 },
    { category: "material", label: "Buttons & trims", amount: 150 },
  ],
  "T-Shirt": [
    { category: "labour", label: "Stitching (karigar)", amount: 100 },
    { category: "labour", label: "Cutting", amount: 20 },
    { category: "material", label: "Rib & thread", amount: 15 },
  ],
  "Co-ord Set": [
    { category: "labour", label: "Stitching (karigar)", amount: 350 },
    { category: "labour", label: "Cutting", amount: 50 },
    { category: "material", label: "Buttons, elastic & thread", amount: 40 },
  ],
  Bandi: [
    { category: "labour", label: "Stitching (karigar)", amount: 350 },
    { category: "labour", label: "Cutting", amount: 50 },
    { category: "material", label: "Lining", amount: 120 },
    { category: "material", label: "Buttons", amount: 50 },
  ],
  Pajama: [
    { category: "labour", label: "Stitching (karigar)", amount: 100 },
    { category: "labour", label: "Cutting", amount: 20 },
    { category: "material", label: "Drawstring & thread", amount: 15 },
  ],
};
