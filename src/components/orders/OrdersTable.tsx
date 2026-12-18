import { Fragment, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, CirclePlus, CircleMinus, AlertTriangle, Flag, Scissors } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ItemStatusBadge, OrderStatusBadge } from "./OrderStatusBadge";
import { ProfitValue } from "@/components/costs/ProfitValue";
import { formatCurrency, formatDate } from "@/lib/formatting";
import type { OrderWithSummary } from "@/types";

function startOfToday(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// Same rule as the Past Due tab: due before today and not handed over.
function isOverdue(order: OrderWithSummary): boolean {
  return order.delivery_date < startOfToday() && order.status !== "delivered" && order.status !== "cancelled";
}

const HEADERS = [
  "",
  "Order No",
  "Customer",
  "Phone",
  "Items",
  "Trial",
  "Delivery",
  "Status",
  "Total",
  "Making Cost",
  "Profit",
  "Due",
  "",
];

const th = "text-left px-3 py-3 text-xs font-medium uppercase tracking-wider text-text-secondary border-b border-border whitespace-nowrap";
const td = "px-3 py-3 text-sm text-text-primary whitespace-nowrap";

// Darzee-style orders table: one row per order, expandable into one sub-row per outfit.
// `hideCustomer` drops the Customer/Phone columns on a customer's own profile.
export function OrdersTable({ orders, hideCustomer = false }: { orders: OrderWithSummary[]; hideCustomer?: boolean }) {
  const headers = hideCustomer ? HEADERS.filter((h) => h !== "Customer" && h !== "Phone") : HEADERS;
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="rounded-lg border border-border overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-surface-secondary">
            {headers.map((h, i) => (
              <th key={i} className={th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => {
            const open = expanded.has(o.id);
            const due = o.total_amount - o.amount_paid;
            const label = o.is_draft ? "draft" : o.order_no;
            return (
              <Fragment key={o.id}>
                <tr
                  className={`border-b border-border transition-colors ${open ? "bg-surface-secondary" : "hover:bg-surface-secondary"}`}
                  data-testid={`order-row-${o.id}`}
                >
                  <td className={`${td} w-px`}>
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-label={`${open ? "Hide" : "Show"} items of order ${label}`}
                      onClick={() => toggle(o.id)}
                      className="text-text-secondary hover:text-accent"
                    >
                      {open ? <CircleMinus className="w-4 h-4" /> : <CirclePlus className="w-4 h-4" />}
                    </button>
                  </td>
                  <td className={td}>
                    {o.is_draft ? <Badge variant="warning">Draft</Badge> : <span className="font-mono font-medium">{o.order_no}</span>}
                  </td>
                  {!hideCustomer && (
                    <>
                      <td className={td}>
                        <Link to={`/customers/${o.customer_id}`} className="hover:text-accent">
                          {o.customer_name}
                        </Link>
                      </td>
                      <td className={`${td} text-text-secondary`}>{o.customer_phone || "—"}</td>
                    </>
                  )}
                  <td className={`${td} text-text-secondary`}>
                    {o.item_count} {o.item_count === 1 ? "item" : "items"}
                  </td>
                  <td className={`${td} text-text-secondary`}>{o.trial_date !== null ? formatDate(o.trial_date) : "—"}</td>
                  <td className={td}>
                    <span className={isOverdue(o) ? "text-error font-medium inline-flex items-center gap-1" : ""}>
                      {isOverdue(o) && <AlertTriangle className="w-3.5 h-3.5" aria-label="Overdue" />}
                      {formatDate(o.delivery_date)}
                    </span>
                  </td>
                  <td className={td}>
                    <OrderStatusBadge status={o.status} />
                  </td>
                  <td className={td}>{formatCurrency(o.total_amount)}</td>
                  <td className={`${td} text-text-secondary`}>{formatCurrency(o.making_cost)}</td>
                  <td className={td}>
                    <ProfitValue amount={o.total_amount} makingCost={o.making_cost} />
                  </td>
                  <td className={td}>
                    {due > 0.005 ? (
                      <span className="text-error font-medium">{formatCurrency(due)}</span>
                    ) : (
                      <Badge variant="success">Paid</Badge>
                    )}
                  </td>
                  <td className={`${td} w-px`}>
                    <Link
                      to={`/orders/${o.id}`}
                      aria-label={`View order ${o.order_no}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary hover:bg-surface-tertiary hover:text-accent"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Link>
                  </td>
                </tr>
                {open &&
                  o.items.map((item) => (
                    <tr key={item.id} className="border-b border-border bg-surface-secondary/50" data-testid={`order-subrow-${item.id}`}>
                      <td className={td} />
                      <td className={`${td} pl-6`} colSpan={hideCustomer ? 1 : 3}>
                        <span className="inline-flex items-center gap-2">
                          <span className="text-text-primary">{item.description}</span>
                          {item.is_priority && (
                            <Flag className="w-3.5 h-3.5 text-error" aria-label="Priority" />
                          )}
                          {item.work_type === "alteration" && (
                            <Scissors className="w-3.5 h-3.5 text-text-secondary" aria-label="Alteration" />
                          )}
                        </span>
                      </td>
                      <td className={`${td} text-text-secondary`}>
                        {item.template_name}
                        {item.qty > 1 ? ` × ${item.qty}` : ""}
                      </td>
                      <td className={`${td} text-text-secondary`}>{item.trial_date !== null ? formatDate(item.trial_date) : "—"}</td>
                      <td className={`${td} text-text-secondary`}>{formatDate(item.delivery_date)}</td>
                      <td className={td}>
                        <ItemStatusBadge status={item.status} />
                      </td>
                      <td className={`${td} text-text-secondary`}>{formatCurrency(item.amount)}</td>
                      <td className={`${td} text-text-secondary`}>{formatCurrency(item.making_cost)}</td>
                      <td className={td}>
                        <ProfitValue amount={item.amount} makingCost={item.making_cost} />
                      </td>
                      <td className={td} />
                      <td className={td} />
                    </tr>
                  ))}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
