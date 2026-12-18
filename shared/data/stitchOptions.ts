// Style choices picked per item when booking (Darzee's "Stitch Options"). Stored on the item as
// { "<set>.<group>": "<choice>" } so a two-piece outfit can hold its top and bottom choices apart.
// Shirt follows Darzee's own list; the other sets are the usual choices for each garment.

export interface StitchOptionGroup {
  key: string;
  label: string;
  choices: string[];
}

export interface StitchOptionSet {
  id: string;
  label: string;
  groups: StitchOptionGroup[];
}

const SETS: Record<string, StitchOptionSet> = {
  shirt: {
    id: "shirt",
    label: "Shirt",
    groups: [
      { key: "collar", label: "Collar", choices: ["Classic", "Mandarin", "Button Down", "Spread", "Cut Way", "Full Cut Way", "Wing", "High", "Chinese"] },
      { key: "sleeve", label: "Sleeve", choices: ["Full", "Half"] },
      { key: "cuff", label: "Cuff type", choices: ["Squared", "Rounded"] },
      { key: "cuffs", label: "Number of cuffs", choices: ["Single", "Double"] },
      { key: "pocket", label: "Pocket", choices: ["None", "Classic", "Square", "Round", "Flap"] },
      { key: "placket", label: "Placket", choices: ["Front American", "Front French", "Concealed Flap", "Studs And Pleats", "Sleeves American Button"] },
      { key: "fit", label: "Fit", choices: ["Slim", "Regular", "Loose"] },
      { key: "body", label: "Body type", choices: ["Big Size", "Straight Shoulders", "Forward Chest", "Down Shoulder", "Round Back"] },
    ],
  },
  pant: {
    id: "pant",
    label: "Pant",
    groups: [
      { key: "fit", label: "Fit", choices: ["Slim", "Regular", "Relaxed"] },
      { key: "pleats", label: "Pleats", choices: ["No Pleat", "Single Pleat", "Double Pleat"] },
      { key: "side_pocket", label: "Side pockets", choices: ["Cross", "Straight", "Jeans Style"] },
      { key: "back_pocket", label: "Back pockets", choices: ["None", "One", "Two"] },
      { key: "waistband", label: "Waistband", choices: ["Belt Loops", "Side Adjusters", "Elastic"] },
      { key: "fly", label: "Fly", choices: ["Zip", "Buttons"] },
      { key: "bottom", label: "Bottom", choices: ["Plain", "Turn-up"] },
    ],
  },
  kurta: {
    id: "kurta",
    label: "Kurta",
    groups: [
      { key: "collar", label: "Collar", choices: ["Mandarin", "Band", "Round Neck", "V-Neck", "Chinese", "Shirt Collar"] },
      { key: "sleeve", label: "Sleeve", choices: ["Full", "Three-quarter", "Half"] },
      { key: "placket", label: "Placket", choices: ["Visible Buttons", "Concealed", "Half Placket"] },
      { key: "pocket", label: "Pockets", choices: ["None", "One Side", "Both Sides", "Chest"] },
      { key: "slit", label: "Side slit", choices: ["Yes", "No"] },
      { key: "length", label: "Length", choices: ["Short", "Knee", "Long"] },
    ],
  },
  pajama: {
    id: "pajama",
    label: "Pajama",
    groups: [
      { key: "style", label: "Style", choices: ["Straight", "Churidar", "Aligarhi", "Patiala", "Dhoti"] },
      { key: "waist", label: "Waist", choices: ["Drawstring", "Elastic", "Both"] },
      { key: "pocket", label: "Pocket", choices: ["None", "One", "Two"] },
    ],
  },
  jacket: {
    id: "jacket",
    label: "Jacket",
    groups: [
      { key: "lapel", label: "Lapel", choices: ["Notch", "Peak", "Shawl", "Mandarin"] },
      { key: "buttons", label: "Buttons", choices: ["One", "Two", "Three", "Double Breasted"] },
      { key: "vent", label: "Vent", choices: ["No Vent", "Centre", "Side"] },
      { key: "pocket", label: "Pockets", choices: ["Flap", "Jetted", "Patch"] },
      { key: "lining", label: "Lining", choices: ["Full", "Half", "Unlined"] },
      { key: "fit", label: "Fit", choices: ["Slim", "Regular"] },
    ],
  },
  waistcoat: {
    id: "waistcoat",
    label: "Waistcoat",
    groups: [
      { key: "neck", label: "Neck", choices: ["Band Collar", "V-Neck", "Round", "Lapel"] },
      { key: "buttons", label: "Buttons", choices: ["Four", "Five", "Six", "Seven"] },
      { key: "pocket", label: "Pockets", choices: ["Welt", "Patch", "Flap"] },
      { key: "back", label: "Back", choices: ["Same Fabric", "Lining Fabric"] },
    ],
  },
  sherwani: {
    id: "sherwani",
    label: "Sherwani",
    groups: [
      { key: "collar", label: "Collar", choices: ["Band", "Mandarin", "Round"] },
      { key: "length", label: "Length", choices: ["Above Knee", "Knee", "Below Knee"] },
      { key: "buttons", label: "Buttons", choices: ["Regular", "Hidden", "Designer"] },
      { key: "cut", label: "Cut", choices: ["Straight", "Angrakha", "Asymmetric"] },
      { key: "lining", label: "Lining", choices: ["Full", "Half"] },
    ],
  },
};

// Built-in garment name → option sets (top first). Custom garments have none.
const BY_GARMENT: Record<string, string[]> = {
  "Men's Shirt": ["shirt"],
  "Kids' Shirt": ["shirt"],
  "Men's Pant / Trouser": ["pant"],
  "Kids' Pant / Shorts": ["pant"],
  "Kurta (Men)": ["kurta"],
  "Kurta Pajama (Men)": ["kurta", "pajama"],
  "Kids' Kurta Pajama": ["kurta", "pajama"],
  "Pathani Suit": ["kurta", "pajama"],
  Pajama: ["pajama"],
  "Men's Night Suit / Pyjama": ["pajama"],
  Sherwani: ["sherwani"],
  "Indo Western": ["sherwani"],
  "Nehru Jacket / Waistcoat": ["waistcoat"],
  Bandi: ["waistcoat"],
  "Blazer / Coat": ["jacket"],
  "Suit (2-Piece)": ["jacket", "pant"],
  "Suit (3-Piece, w/ Waistcoat)": ["jacket", "waistcoat", "pant"],
  "Wedding Suit": ["jacket", "pant"],
  "Safari Suit": ["shirt", "pant"],
  "Co-ord Set": ["shirt", "pant"],
};

export function stitchOptionSetsFor(garmentName: string | undefined): StitchOptionSet[] {
  if (!garmentName) return [];
  return (BY_GARMENT[garmentName] ?? []).map((id) => SETS[id]);
}

export function stitchOptionKey(setId: string, groupKey: string): string {
  return `${setId}.${groupKey}`;
}

// "Collar: Mandarin · Sleeve: Half", in catalog order; unknown keys (renamed choices) go last.
export function describeStitchOptions(garmentName: string | undefined, options: Record<string, string>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const sets = stitchOptionSetsFor(garmentName);
  for (const set of sets) {
    for (const group of set.groups) {
      const key = stitchOptionKey(set.id, group.key);
      if (!options[key]) continue;
      seen.add(key);
      out.push(sets.length > 1 ? `${set.label} ${group.label.toLowerCase()}: ${options[key]}` : `${group.label}: ${options[key]}`);
    }
  }
  for (const [key, value] of Object.entries(options)) {
    if (!seen.has(key)) out.push(`${key}: ${value}`);
  }
  return out;
}
