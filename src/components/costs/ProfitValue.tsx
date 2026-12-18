import { formatCurrency } from "@/lib/formatting";
import { marginPercent } from "@/lib/costs";

interface ProfitValueProps {
  amount: number;
  makingCost: number;
  showMargin?: boolean;
  className?: string;
}

// Profit = selling amount − making cost. Green when positive, red when the garment loses money.
export function ProfitValue({ amount, makingCost, showMargin = false, className = "" }: ProfitValueProps) {
  const profit = amount - makingCost;
  const margin = marginPercent(amount, makingCost);
  const tone = profit < 0 ? "text-error" : profit > 0 ? "text-success-dark" : "text-text-secondary";
  return (
    <span className={`${tone} font-medium ${className}`}>
      {formatCurrency(profit)}
      {showMargin && margin !== null && <span className="text-text-muted font-normal"> ({margin}%)</span>}
    </span>
  );
}
