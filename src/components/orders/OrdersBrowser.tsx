import { useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OrdersTable } from "@/components/orders/OrdersTable";
import { ITEM_STATUS_META } from "@/components/orders/OrderStatusBadge";
import { useOrdersList, useOrderTabCounts } from "@/hooks/useOrders";
import { ITEM_STATUSES, ORDER_TABS } from "@shared/types";
import type { OrderTab } from "@/types";
import { Plus, Package } from "lucide-react";

export const ORDER_TAB_LABEL: Record<OrderTab, string> = {
  active: "Active",
  past_due: "Past Due",
  upcoming: "Upcoming",
  pending_payment: "Pending Payment",
  delivered: "Delivered",
  draft: "Draft",
  cancelled: "Cancelled",
};

const EMPTY_TEXT: Record<OrderTab, string> = {
  active: "No orders in progress.",
  past_due: "Nothing is overdue.",
  upcoming: "No deliveries coming up.",
  pending_payment: "No ready or delivered orders are waiting on payment.",
  delivered: "No delivered orders yet.",
  draft: "No saved drafts.",
  cancelled: "No cancelled orders.",
};

// Tabs that filter by outfit progress vs. by delivery day (as in Darzee).
const OUTFIT_FILTER_TABS: OrderTab[] = ["active", "past_due", "upcoming"];
const DATE_FILTER_TABS: OrderTab[] = ["pending_payment", "delivered"];

function dayRange(value: string): { deliveryFrom?: number; deliveryTo?: number } {
  if (!value) return {};
  const from = new Date(`${value}T00:00:00`).getTime();
  return { deliveryFrom: from, deliveryTo: from + 86400000 - 1 };
}

const selectClass =
  "h-10 px-3 py-2 rounded-md border border-border bg-surface text-sm text-text-primary focus:ring-2 focus:ring-accent focus:border-accent";

interface OrdersBrowserProps {
  tab: OrderTab;
  onTabChange: (tab: OrderTab) => void;
  // Only this customer's orders (customer profile).
  customerId?: string;
  newOrderHref: string;
}

// Darzee's order tabs with counts, the per-tab filter, search and the expandable table.
export function OrdersBrowser({ tab, onTabChange, customerId, newOrderHref }: OrdersBrowserProps) {
  const [search, setSearch] = useState("");
  const [itemStatus, setItemStatus] = useState("");
  const [deliveryDay, setDeliveryDay] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const showOutfitFilter = OUTFIT_FILTER_TABS.includes(tab);
  const showDateFilter = DATE_FILTER_TABS.includes(tab);

  const { data, isLoading, isFetching } = useOrdersList({
    tab,
    customerId,
    search: search.trim() || undefined,
    itemStatus: showOutfitFilter && itemStatus ? itemStatus : undefined,
    ...(showDateFilter ? dayRange(deliveryDay) : {}),
    page,
    pageSize,
  });
  const { data: counts } = useOrderTabCounts({ customerId, search: search.trim() || undefined });

  const orders = data?.items ?? [];
  const total = data?.total ?? 0;
  const filtered = !!search.trim() || (showOutfitFilter && !!itemStatus) || (showDateFilter && !!deliveryDay);

  const selectTab = (next: OrderTab) => {
    onTabChange(next);
    setItemStatus("");
    setDeliveryDay("");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <Input
        placeholder="Search by order no, customer name or phone…"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
        aria-label="Search orders"
        className="max-w-md"
      />

      <div className="flex gap-1 overflow-x-auto border-b border-border" role="tablist" aria-label="Order tabs">
        {ORDER_TABS.map((t) => {
          const selected = t === tab;
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={selected}
              data-testid={`order-tab-${t}`}
              onClick={() => selectTab(t)}
              className={`whitespace-nowrap px-3 py-2.5 text-sm border-b-2 -mb-px transition-colors ${
                selected
                  ? "border-accent text-accent font-medium"
                  : "border-transparent text-text-secondary hover:text-text-primary"
              }`}
            >
              {ORDER_TAB_LABEL[t]}
              <span className={selected ? "" : "text-text-muted"}> ({counts?.[t] ?? "…"})</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-end gap-4">
        {showOutfitFilter && (
          <div>
            <label className="block text-text-secondary text-xs font-medium mb-1">Outfit status</label>
            <select
              aria-label="Filter by outfit status"
              value={itemStatus}
              onChange={(e) => {
                setItemStatus(e.target.value);
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="">Any status</option>
              {ITEM_STATUSES.filter((st) => st !== "delivered").map((st) => (
                <option key={st} value={st}>
                  {ITEM_STATUS_META[st].label}
                </option>
              ))}
            </select>
          </div>
        )}
        {showDateFilter && (
          <div>
            <label className="block text-text-secondary text-xs font-medium mb-1">Delivery date</label>
            <div className="flex items-center gap-2">
              <Input
                type="date"
                aria-label="Filter by delivery date"
                value={deliveryDay}
                onChange={(e) => {
                  setDeliveryDay(e.target.value);
                  setPage(1);
                }}
                className="w-44"
              />
              {deliveryDay && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setDeliveryDay("")}>
                  Clear
                </Button>
              )}
            </div>
          </div>
        )}
        {isFetching && !isLoading && <span className="text-text-muted text-sm pb-2">Updating…</span>}
      </div>

      {isLoading ? (
        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full">
            <tbody>
              {[...Array(5)].map((_, i) => (
                <tr key={i} className="border-b border-border">
                  {[...Array(6)].map((__, j) => (
                    <td key={j} className="px-4 py-3">
                      <div className="h-4 rounded bg-surface-secondary animate-pulse" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={Package}
          title={filtered ? "No matching orders" : `No ${ORDER_TAB_LABEL[tab].toLowerCase()} orders`}
          description={filtered ? "Try adjusting your search or filters." : EMPTY_TEXT[tab]}
          action={
            <Button asChild>
              <Link to={newOrderHref}>
                <Plus className="w-4 h-4 mr-2" />
                New Order
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          <OrdersTable orders={orders} hideCustomer={!!customerId} />
          {total > pageSize && (
            <div className="flex items-center justify-between mt-4">
              <span className="text-text-secondary text-sm">
                Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total} results
              </span>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page * pageSize >= total}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
