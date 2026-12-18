import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LucideIcon } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string | number;
  trend?: { label: string; value: number; positive: boolean };
  icon?: LucideIcon;
  iconColor?: string;
}

export function StatCard({ label, value, trend, icon: Icon, iconColor = "var(--color-accent)" }: StatCardProps) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-text-secondary text-sm font-medium">{label}</p>
            <p className="text-text-primary font-semibold text-[30px] mt-1">{value}</p>
            {trend && (
              <Badge variant={trend.positive ? "success" : "destructive"} className="mt-2 rounded-sm px-2 py-0.5 text-xs">
                {trend.positive ? "↑" : "↓"} {Math.abs(trend.value)}%
              </Badge>
            )}
          </div>
          {Icon && (
            <div className="w-12 h-12 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${iconColor}15` }}>
              <Icon className="w-6 h-6" style={{ color: iconColor }} aria-hidden="true" />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}