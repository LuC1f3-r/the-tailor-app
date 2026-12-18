import { Badge, type BadgeProps } from "@/components/ui/badge";
import type { ItemStatus, OrderStatus } from "@/types";

type BadgeVariant = NonNullable<BadgeProps["variant"]>;

// Darzee's workflow: Accepted → Cutting → Stitching → Finishing → Ready → Delivered.
export const ITEM_STATUS_META: Record<ItemStatus, { label: string; badge: BadgeVariant }> = {
  accepted: { label: "Accepted", badge: "secondary" },
  cutting: { label: "Cutting", badge: "info" },
  stitching: { label: "Stitching", badge: "info" },
  finishing: { label: "Finishing", badge: "info" },
  ready: { label: "Ready", badge: "warning" },
  delivered: { label: "Delivered", badge: "success" },
};

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; badge: BadgeVariant }> = {
  ...ITEM_STATUS_META,
  cancelled: { label: "Cancelled", badge: "destructive" },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const meta = ORDER_STATUS_META[status];
  return (
    <Badge variant={meta.badge} data-testid={`order-status-${status}`}>
      {meta.label}
    </Badge>
  );
}

export function ItemStatusBadge({ status }: { status: ItemStatus }) {
  const meta = ITEM_STATUS_META[status];
  return <Badge variant={meta.badge}>{meta.label}</Badge>;
}
