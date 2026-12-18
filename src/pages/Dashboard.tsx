import { useState } from "react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/shared/LoadingState";
import { InternalTag } from "@/components/costs/InternalTag";
import { ProfitValue } from "@/components/costs/ProfitValue";
import { KpiTile } from "@/components/dashboard/KpiTile";
import { BarList } from "@/components/dashboard/BarList";
import { SplitMeter } from "@/components/dashboard/SplitMeter";
import { RevenueCostChart } from "@/components/dashboard/RevenueCostChart";
import { useDashboard } from "@/hooks/useDashboard";
import { currentMonth, monthRange } from "@shared/dashboard";
import { COST_CATEGORY_LABEL } from "@/lib/costs";
import { PAYMENT_METHOD_LABEL } from "@/lib/payments";
import { WORK_TYPE_LABEL } from "@/lib/itemDetails";
import { formatCurrency } from "@/lib/formatting";

function shiftMonth(month: string, by: number): string {
  const { start } = monthRange(month);
  const d = new Date(start);
  d.setMonth(d.getMonth() + by);
  return currentMonth(d.getTime());
}

const th = "text-left px-3 py-2 text-xs font-medium uppercase tracking-wider text-text-secondary border-b border-border whitespace-nowrap";
const td = "px-3 py-2 text-sm whitespace-nowrap tabular-nums";

function Panel({ title, aside, children, testId }: { title: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode; testId?: string }) {
  return (
    <Card data-testid={testId}>
      <CardContent className="p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-text-primary font-medium inline-flex items-center gap-2">{title}</h3>
          {aside && <span className="text-text-secondary text-sm">{aside}</span>}
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

// Darzee's monthly dashboard, plus the shop's own numbers: making cost, profit and margin.
function Dashboard() {
  const [month, setMonth] = useState(currentMonth());
  const { data, isLoading, isError, error } = useDashboard(month);
  const monthLabel = format(new Date(monthRange(month).start), "MMMM yyyy");
  const isCurrent = month === currentMonth();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-text-primary font-semibold text-xl">Dashboard</h1>
          <p className="text-text-secondary text-sm">{monthLabel} · orders booked this month</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Input
            type="month"
            aria-label="Dashboard month"
            value={month}
            max={currentMonth()}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            className="w-44"
          />
          <Button
            variant="outline"
            size="icon"
            aria-label="Next month"
            disabled={isCurrent}
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
          <Button asChild>
            <Link to="/orders/new" className="flex items-center gap-2">
              <Plus className="w-4 h-4" />
              New Order
            </Link>
          </Button>
        </div>
      </div>

      {isLoading ? (
        <LoadingState variant="card" />
      ) : isError || !data ? (
        <p className="text-error text-sm">{error instanceof Error ? error.message : "Could not load the dashboard"}</p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiTile testId="kpi-sales" label="Total sales" value={formatCurrency(data.kpis.total_sales)} note={`${data.kpis.orders_received} orders booked`} />
            <KpiTile
              testId="kpi-cost"
              label={<>Making cost <InternalTag /></>}
              value={formatCurrency(data.kpis.making_cost)}
              note="Labour, fabric, material"
            />
            <KpiTile
              testId="kpi-profit"
              label={<>Profit <InternalTag /></>}
              value={formatCurrency(data.kpis.profit)}
              tone={data.kpis.profit < 0 ? "negative" : data.kpis.profit > 0 ? "positive" : "default"}
              note={data.kpis.margin === null ? "No sales yet" : `${data.kpis.margin}% margin`}
            />
            <KpiTile testId="kpi-received" label="Amount received" value={formatCurrency(data.kpis.amount_received)} note="Payments taken this month" />
            <KpiTile testId="kpi-orders-received" label="Orders received" value={String(data.kpis.orders_received)} />
            <KpiTile testId="kpi-orders-closed" label="Orders closed" value={String(data.kpis.orders_closed)} note="Delivered this month" />
            <KpiTile testId="kpi-new-customers" label="New customers" value={`+${data.kpis.new_customers}`} />
            <KpiTile testId="kpi-total-customers" label="Total customers" value={String(data.kpis.total_customers)} />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2">
              <Panel title="Sales vs making cost by week" aside={`Total ${formatCurrency(data.kpis.total_sales)}`} testId="panel-weekly">
                <RevenueCostChart
                  data={data.weekly.map((w) => ({ name: w.week, revenue: w.sales, making_cost: w.making_cost }))}
                  orientation="columns"
                  revenueLabel="Sales"
                  height={240}
                  ariaLabel={`Weekly sales and making cost for ${monthLabel}: ${data.weekly
                    .map((w) => `${w.week} ${formatCurrency(w.sales)} sales, ${formatCurrency(w.making_cost)} cost`)
                    .join("; ")}`}
                />
              </Panel>
            </div>
            <Panel title="Top customers" testId="panel-top-customers">
              {data.top_customers.length === 0 ? (
                <p className="text-text-muted text-sm py-6 text-center">No orders booked this month.</p>
              ) : (
                <ol className="space-y-3">
                  {data.top_customers.map((c, i) => (
                    <li key={c.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="min-w-0">
                        <Link to={`/customers/${c.id}`} className="block truncate font-medium text-text-primary hover:text-accent">
                          {i + 1}. {c.name}
                        </Link>
                        <span className="block text-text-muted text-xs">
                          {c.phone} · {c.orders} {c.orders === 1 ? "order" : "orders"}
                        </span>
                      </span>
                      <span className="text-right tabular-nums">
                        <span className="block font-medium text-text-primary">{formatCurrency(c.sales)}</span>
                        <span className="block text-xs">
                          <ProfitValue amount={c.sales} makingCost={c.sales - c.profit} />
                          <span className="text-text-muted"> profit</span>
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </Panel>
          </div>

          <Panel title={<>Revenue vs making cost by outfit <InternalTag /></>} testId="panel-outfits">
            {data.outfits.length === 0 ? (
              <p className="text-text-muted text-sm py-6 text-center">No outfits booked this month.</p>
            ) : (
              <>
                <RevenueCostChart
                  data={data.outfits.slice(0, 8).map((o) => ({ name: o.outfit, revenue: o.revenue, making_cost: o.making_cost }))}
                  orientation="bars"
                  revenueLabel="Revenue"
                  height={Math.max(160, Math.min(8, data.outfits.length) * 56)}
                  ariaLabel="Revenue and making cost per outfit; the same numbers are in the table below"
                />
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full border-collapse" data-testid="outfit-table">
                    <thead>
                      <tr className="bg-surface-secondary">
                        {["Outfit", "Pieces", "Avg price", "Avg cost / piece", "Revenue", "Making cost", "Profit", "Margin"].map((h) => (
                          <th key={h} className={th}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.outfits.map((o) => (
                        <tr key={o.outfit} className="border-b border-border last:border-b-0">
                          <td className={`${td} text-text-primary`}>{o.outfit}</td>
                          <td className={`${td} text-text-secondary`}>{o.pieces}</td>
                          <td className={`${td} text-text-secondary`}>{formatCurrency(o.avg_price)}</td>
                          <td className={`${td} text-text-secondary`}>{formatCurrency(o.avg_cost)}</td>
                          <td className={`${td} text-text-primary`}>{formatCurrency(o.revenue)}</td>
                          <td className={`${td} text-text-secondary`}>{formatCurrency(o.making_cost)}</td>
                          <td className={td}><ProfitValue amount={o.revenue} makingCost={o.making_cost} /></td>
                          <td className={`${td} text-text-secondary`}>{o.margin === null ? "—" : `${o.margin}%`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Panel>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Panel title="Stitching vs alteration" testId="panel-work-split">
              <SplitMeter
                emptyText="No sales this month."
                parts={data.work_split.map((w, i) => ({
                  key: w.work_type,
                  label: WORK_TYPE_LABEL[w.work_type],
                  value: w.amount,
                  color: i === 0 ? "var(--color-chart-1)" : "var(--color-chart-3)",
                }))}
              />
            </Panel>
            <Panel title="Payments by mode" aside={formatCurrency(data.kpis.amount_received)} testId="panel-payments">
              <BarList
                ariaLabel="Payments received by mode"
                color="var(--color-chart-1)"
                emptyText="No payments this month."
                rows={data.payment_split.map((p) => ({ key: p.method, label: PAYMENT_METHOD_LABEL[p.method], value: p.amount }))}
              />
            </Panel>
            <Panel title={<>Making cost by type <InternalTag /></>} aside={formatCurrency(data.kpis.making_cost)} testId="panel-cost-types">
              <BarList
                ariaLabel="Making cost by type"
                color="var(--color-chart-2)"
                emptyText="No making cost recorded this month."
                rows={data.cost_by_category.map((c) => ({ key: c.category, label: COST_CATEGORY_LABEL[c.category], value: c.amount }))}
              />
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}

export { Dashboard };
