// One line drawing per garment family, on a 24×24 grid (same weight as the lucide icons).
// Garments are matched by name, so a shop's own garment ("Linen Kurta") still gets the right one.
export type OutfitKind =
  | "shirt" | "tshirt" | "kurta" | "kurtaPajama" | "sherwani" | "indoWestern" | "vest" | "blazer"
  | "suit" | "safari" | "trouser" | "shorts" | "pajama" | "dhoti" | "dress" | "apron" | "coord" | "other";

const RULES: Array<[RegExp, OutfitKind]> = [
  [/apron/, "apron"],
  [/frock|dress|gown/, "dress"],
  [/co-?ord|night suit/, "coord"],
  [/kurta\s*(pajama|pyjama)|pathani|salwar/, "kurtaPajama"],
  [/indo\s*western/, "indoWestern"],
  [/sherwani|achkan/, "sherwani"],
  [/safari/, "safari"],
  [/suit|tuxedo/, "suit"], // before vest: "Suit (3-Piece, w/ Waistcoat)" is a suit
  [/waist\s*coat|nehru|bandi|vest|jacket/, "vest"],
  [/blazer|coat/, "blazer"],
  [/t-?\s?shirt|tee/, "tshirt"],
  [/shirt/, "shirt"],
  [/kurta|kurti/, "kurta"],
  [/dhoti|lungi/, "dhoti"],
  [/shorts|kids'? pant/, "shorts"],
  [/pajama|pyjama/, "pajama"],
  [/pant|trouser|jeans|chino/, "trouser"],
];

export function outfitKind(name: string): OutfitKind {
  const n = name.toLowerCase();
  return RULES.find(([re]) => re.test(n))?.[1] ?? "other";
}

const dot = (cx: number, cy: number) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={0.7} fill="currentColor" stroke="none" />;

const SHAPES: Record<OutfitKind, React.ReactNode> = {
  shirt: (
    <>
      <path d="M8 3 4 5 2 10l3 1 1-2v12h12V9l1 2 3-1-2-5-4-2-2 2h-4Z" />
      <path d="m10 5 2 3 2-3M12 8v13" />
    </>
  ),
  tshirt: <path d="M8 3 3 6l2 4 2-1v12h10V9l2 1 2-4-5-3q-4 3-8 0Z" />,
  kurta: (
    <>
      <path d="M8 2 3 5l-1 7h3l1-3v13h12V9l1 3h3l-1-7-5-3q-4 2-8 0Z" />
      <path d="M12 3.5V10" />
      {dot(12, 6)}
      {dot(12, 8.5)}
    </>
  ),
  kurtaPajama: (
    <>
      <path d="M8 2 4 4.5 3 10h2.5l1-2v7h11V8l1 2H21l-1-5.5L16 2q-4 1.5-8 0Z" />
      <path d="M12 3v5M8 15l-.5 7h3l1.5-5 1.5 5h3l-.5-7" />
    </>
  ),
  sherwani: (
    <>
      <path d="M8 3 4 6l-1 7h2.5l1-3v12h11V10l1 3H21l-1-7-4-3H8Z" />
      <path d="M10 3v2h4V3M12 5v17" />
      {dot(13.2, 8)}
      {dot(13.2, 11)}
      {dot(13.2, 14)}
      {dot(13.2, 17)}
    </>
  ),
  indoWestern: (
    <>
      <path d="M8 3 4 6l-1 7h2.5l1-3v12h11V10l1 3H21l-1-7-4-3H8Z" />
      <path d="m10 3 5 19M10 3v2h4V3" />
      {dot(12.4, 9)}
      {dot(13.4, 13)}
      {dot(14.4, 17)}
    </>
  ),
  vest: (
    <>
      <path d="M7 3 5 6v14l4 1 3-2 3 2 4-1V6l-2-3-2 1-3 8-3-8Z" />
      {dot(12, 14.5)}
      {dot(12, 17.5)}
    </>
  ),
  blazer: (
    <>
      <path d="M8 3 4 5 3 21h18L20 5l-4-2-4 10Z" />
      <path d="m8 3 2 6 2 4 2-4 2-6M6.5 21V11M17.5 21V11" />
      {dot(12, 16)}
      {dot(12, 19)}
    </>
  ),
  suit: (
    <>
      <path d="M8 3 4 5 3 21h18L20 5l-4-2-4 10Z" />
      <path d="m8 3 2 6 2 4 2-4 2-6M6.5 21V11M17.5 21V11" />
      <path d="m12 5.5-.9 2 .9 4.5.9-4.5Z" fill="currentColor" />
      {dot(12, 17)}
    </>
  ),
  safari: (
    <>
      <path d="M8 3 4 5 2 10l3 1 1-2v12h12V9l1 2 3-1-2-5-4-2-2 2h-4Z" />
      <path d="m10 5 2 3 2-3M12 8v13M6 14h12M7.5 7.5h3v2.5h-3ZM13.5 7.5h3v2.5h-3Z" />
    </>
  ),
  trouser: <path d="M7 2h10l1 20h-4.5L12 9l-1.5 13H6L7 2ZM7 5h10" />,
  shorts: <path d="M6 5h12l1.5 11h-6L12 10l-1.5 6h-6L6 5ZM6 8h12" />,
  pajama: <path d="M6 3h12l1.5 19H14l-2-12-2 12H4.5L6 3ZM6 6h12M11 6l-1 3M13 6l1 3" />,
  dhoti: <path d="M5 3h14l2 17-6 1-3-8-3 8-6-1L5 3ZM5 5.5h14M8 6q4 6 8 0" />,
  dress: <path d="M9 2h6l-1 5 5 14H5l5-14-1-5ZM10 7h4" />,
  apron: <path d="M8 2h8v5l2 1v13H6V8l2-1V2ZM9 14h6v4H9ZM6 9 3 10M18 9l3 1" />,
  coord: (
    <>
      <path d="M8 3 4 5 3 9h2.5l1-1v4h11V8l1 1H21l-1-4-4-2q-4 2-8 0Z" />
      <path d="M7 14h10l1 8h-4.5L12 17l-1.5 5H6l1-8Z" />
    </>
  ),
  other: <path d="M10 5a2 2 0 1 1 2 2v1.5L3 15q-1 2 1 2h16q2 0 1-2l-9-6.5" />,
};

export function OutfitIcon({ name, className }: { name: string; className?: string }) {
  const kind = outfitKind(name);
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      data-outfit-icon={kind}
    >
      {SHAPES[kind]}
    </svg>
  );
}
