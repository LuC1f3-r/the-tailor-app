import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";

interface KpiTileProps {
  label: ReactNode;
  value: string;
  // Second line under the value (e.g. margin, "this month").
  note?: ReactNode;
  // Value colour for profit/loss; text tokens only, never a series colour.
  tone?: "default" | "positive" | "negative";
  testId?: string;
}

const TONE: Record<NonNullable<KpiTileProps["tone"]>, string> = {
  default: "text-text-primary",
  positive: "text-success-dark",
  negative: "text-error",
};

export function KpiTile({ label, value, note, tone = "default", testId }: KpiTileProps) {
  return (
    <Card data-testid={testId}>
      <CardContent className="p-5">
        <div className="text-text-secondary text-sm font-medium flex items-center gap-2">{label}</div>
        <p className={`font-semibold text-2xl mt-1 tabular-nums ${TONE[tone]}`}>{value}</p>
        {note && <div className="text-text-muted text-xs mt-1">{note}</div>}
      </CardContent>
    </Card>
  );
}
