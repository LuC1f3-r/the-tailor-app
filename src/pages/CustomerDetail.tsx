import { useMemo, useState } from "react";
import { useParams, Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/EmptyState";
import { LoadingState } from "@/components/shared/LoadingState";
import { InternalTag } from "@/components/costs/InternalTag";
import { CustomerFormDialog } from "@/components/customers/CustomerFormDialog";
import { OrdersBrowser } from "@/components/orders/OrdersBrowser";
import { OutfitGrid } from "@/components/orders/OutfitGrid";
import { MeasurementList } from "@/components/measurements/MeasurementList";
import { MeasurementEntryDialog } from "@/components/measurements/MeasurementEntryDialog";
import { MeasurementDetailDialog } from "@/components/measurements/MeasurementDetailDialog";
import { useCustomer, useCustomerStats, useDeleteCustomer } from "@/hooks/useCustomers";
import { useMeasurementsByCustomer, useDeleteMeasurement } from "@/hooks/useMeasurements";
import { usePaymentsByCustomer } from "@/hooks/useOrders";
import { useTemplates } from "@/hooks/useTemplates";
import { PAYMENT_METHOD_LABEL } from "@/lib/payments";
import { GENDER_LABEL, formatAddress, formatBirthday, initials } from "@/lib/customer";
import { whatsAppChatLink } from "@/lib/whatsapp";
import { formatPhone, formatDate, formatCurrency } from "@/lib/formatting";
import type { MeasurementWithTemplate, OrderTab } from "@/types";
import {
  Plus,
  Edit,
  Trash2,
  Ruler,
  Package,
  CreditCard,
  ArrowLeft,
  Cake,
  Mail,
  MapPin,
  MessageCircle,
  StickyNote,
} from "lucide-react";

type View = "orders" | "measurements" | "payments";
const VIEWS: View[] = ["orders", "measurements", "payments"];

function Stat({ label, value, tone, note, testId }: { label: React.ReactNode; value: string; tone?: string; note?: string; testId: string }) {
  return (
    <div data-testid={testId} className="rounded-lg bg-surface-secondary px-3 py-2.5">
      <dt className="text-text-secondary text-xs font-medium flex items-center gap-1.5">{label}</dt>
      <dd className={`text-base font-semibold tabular-nums ${tone ?? "text-text-primary"}`}>{value}</dd>
      {note && <dd className="text-text-muted text-xs">{note}</dd>}
    </div>
  );
}

// Darzee's customer profile: details and money on the left; Orders / Measurements / Payments on the right.
function CustomerDetail() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const viewParam = searchParams.get("view") as View | null;
  const view: View = viewParam && VIEWS.includes(viewParam) ? viewParam : "orders";

  const { data: customer, isLoading } = useCustomer(id);
  const { data: stats } = useCustomerStats(id || null);
  const { data: measurements, isLoading: measurementsLoading } = useMeasurementsByCustomer(id || null);
  const { data: templates } = useTemplates();
  const { data: payments } = usePaymentsByCustomer(id || null);
  const deleteMeasurement = useDeleteMeasurement();
  const deleteCustomer = useDeleteCustomer();

  const [orderTab, setOrderTab] = useState<OrderTab>("active");
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDeleteCustomer, setConfirmDeleteCustomer] = useState(false);

  const [entryOpen, setEntryOpen] = useState(false);
  const [entryMode, setEntryMode] = useState<"create" | "edit" | "reuse">("create");
  const [entryId, setEntryId] = useState<string | null>(null);
  const [entryTemplateId, setEntryTemplateId] = useState<string | null>(null);
  const [entryPrefillId, setEntryPrefillId] = useState<string | null>(null);

  const [detailId, setDetailId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  // Saved measurements per outfit, newest first (the list query already sorts that way).
  const byTemplate = useMemo(() => {
    const map = new Map<string, MeasurementWithTemplate[]>();
    for (const m of measurements ?? []) map.set(m.template_id, [...(map.get(m.template_id) ?? []), m]);
    return map;
  }, [measurements]);

  const setView = (next: string) => setSearchParams(next === "orders" ? {} : { view: next }, { replace: true });

  // Picking an outfit starts a new dated record from the latest saved one, so history is kept.
  const openOutfit = (templateId: string) => {
    setEntryMode("create");
    setEntryId(null);
    setEntryTemplateId(templateId);
    setEntryPrefillId(byTemplate.get(templateId)?.[0]?.id ?? null);
    setEntryOpen(true);
  };

  const openEdit = (measurementId: string) => {
    setDetailId(null);
    setEntryMode("edit");
    setEntryId(measurementId);
    setEntryTemplateId(null);
    setEntryPrefillId(null);
    setEntryOpen(true);
  };

  const openReuse = (measurementId: string) => {
    setDetailId(null);
    setEntryMode("reuse");
    setEntryId(measurementId);
    setEntryTemplateId(null);
    setEntryPrefillId(null);
    setEntryOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteMeasurement.mutateAsync(deleteTarget.id);
    setDeleteTarget(null);
  };

  const removeCustomer = async () => {
    await deleteCustomer.mutateAsync(id);
    navigate("/customers");
  };

  if (isLoading) return <LoadingState variant="card" />;
  if (!customer) return <div className="text-center py-12">Customer not found</div>;

  const address = formatAddress(customer);
  const newOrderHref = `/orders/new?customer=${customer.id}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => navigate("/customers")} className="-ml-2">
          <ArrowLeft className="w-4 h-4" />
          Customers
        </Button>
        <Button asChild>
          <Link to={newOrderHref}>
            <Plus className="w-4 h-4" />
            Create Order
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[20rem_minmax(0,1fr)] gap-6 items-start">
        <Card>
          <CardContent className="p-6 space-y-5">
            <div className="flex items-start gap-4">
              <span
                aria-hidden="true"
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent-muted text-accent font-semibold text-lg"
              >
                {initials(customer.name)}
              </span>
              <div className="min-w-0">
                <h1 className="text-text-primary font-semibold text-xl leading-tight break-words">{customer.name}</h1>
                <p className="text-text-secondary text-sm tabular-nums">{formatPhone(customer.phone)}</p>
                <p className="text-text-secondary text-sm flex items-center gap-1.5 mt-0.5" data-testid="customer-birthday">
                  <Cake className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />
                  {customer.dob ? formatBirthday(customer.dob) : <span className="text-text-muted">Birthday not added</span>}
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" size="icon" asChild>
                <a href={whatsAppChatLink(customer.phone)} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${customer.name}`}>
                  <MessageCircle className="w-4 h-4" />
                </a>
              </Button>
              <Button variant="outline" size="icon" onClick={() => setEditOpen(true)} aria-label="Edit customer">
                <Edit className="w-4 h-4" />
              </Button>
              <Button variant="outline" size="icon" onClick={() => setConfirmDeleteCustomer(true)} aria-label="Delete customer">
                <Trash2 className="w-4 h-4 text-error" />
              </Button>
            </div>

            <ul className="space-y-2 text-sm" data-testid="customer-details">
              <li className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 mt-0.5 text-text-muted shrink-0" aria-hidden="true" />
                {customer.email ? <span className="text-text-primary break-all">{customer.email}</span> : <span className="text-text-muted">Email not added</span>}
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 mt-0.5 text-text-muted shrink-0" aria-hidden="true" />
                {address ? <span className="text-text-primary">{address}</span> : <span className="text-text-muted">Address not added</span>}
              </li>
              {customer.notes && (
                <li className="flex items-start gap-2.5">
                  <StickyNote className="w-4 h-4 mt-0.5 text-text-muted shrink-0" aria-hidden="true" />
                  <span className="text-text-secondary">{customer.notes}</span>
                </li>
              )}
            </ul>

            <dl className="grid grid-cols-2 gap-2" aria-label="Customer totals">
              <Stat testId="stat-pending" label="Pending" value={stats ? formatCurrency(stats.pending) : "…"}
                tone={stats && stats.pending > 0 ? "text-error" : undefined} />
              <Stat testId="stat-orders" label="Orders" value={stats ? String(stats.orders) : "…"}
                note={stats?.last_order_date ? `Last ${formatDate(stats.last_order_date)}` : undefined} />
              <Stat testId="stat-revenue" label="Revenue" value={stats ? formatCurrency(stats.revenue) : "…"} />
              <Stat testId="stat-cost" label={<>Making cost <InternalTag /></>} value={stats ? formatCurrency(stats.making_cost) : "…"} />
              <div className="col-span-2">
                <Stat
                  testId="stat-profit"
                  label={<>Profit <InternalTag /></>}
                  value={stats ? formatCurrency(stats.profit) : "…"}
                  tone={stats ? (stats.profit < 0 ? "text-error" : stats.profit > 0 ? "text-success-dark" : undefined) : undefined}
                  note={stats ? (stats.margin === null ? "No orders yet" : `${stats.margin}% margin`) : undefined}
                />
              </div>
            </dl>
            <p className="text-text-muted text-xs">Drafts and cancelled orders aren't counted.</p>

            <dl className="text-xs text-text-muted flex flex-wrap gap-x-4 gap-y-1">
              {customer.gender && (
                <div className="flex gap-1">
                  <dt>Gender</dt>
                  <dd className="text-text-secondary">{GENDER_LABEL[customer.gender]}</dd>
                </div>
              )}
              <div className="flex gap-1">
                <dt>Customer since</dt>
                <dd className="text-text-secondary">{formatDate(customer.created_at)}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Tabs value={view} onValueChange={setView}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="orders">
              <Package className="w-4 h-4 mr-2" />
              Orders
            </TabsTrigger>
            <TabsTrigger value="measurements">
              <Ruler className="w-4 h-4 mr-2" />
              Measurements
            </TabsTrigger>
            <TabsTrigger value="payments">
              <CreditCard className="w-4 h-4 mr-2" />
              Payments
            </TabsTrigger>
          </TabsList>

          <TabsContent value="orders" className="mt-4">
            <OrdersBrowser tab={orderTab} onTabChange={setOrderTab} customerId={customer.id} newOrderHref={newOrderHref} />
          </TabsContent>

          <TabsContent value="measurements" className="mt-4 space-y-6">
            <Card>
              <CardContent className="p-6 space-y-4">
                <div>
                  <h3 className="text-text-primary font-medium">Select outfit type</h3>
                  <p className="text-text-secondary text-sm">
                    Opens with the last saved measurements for that outfit. Saving keeps the old ones as history.
                  </p>
                </div>
                <OutfitGrid
                  templates={templates ?? []}
                  onPick={(t) => openOutfit(t.id)}
                  ariaLabel={(t) => `Measure ${t.name}`}
                  note={(t) => {
                    const n = byTemplate.get(t.id)?.length ?? 0;
                    return n ? `${n} saved` : null;
                  }}
                />
              </CardContent>
            </Card>

            <div className="space-y-3">
              <h3 className="text-text-primary font-medium">Saved measurements</h3>
              {measurementsLoading ? (
                <LoadingState variant="text" />
              ) : measurements && measurements.length > 0 ? (
                <MeasurementList
                  measurements={measurements}
                  onView={setDetailId}
                  onEdit={openEdit}
                  onReuse={openReuse}
                  onDelete={(m) => setDeleteTarget({ id: m.id, name: m.name })}
                />
              ) : (
                <EmptyState
                  icon={Ruler}
                  title="No measurements recorded"
                  description="Pick an outfit above to take this customer's measurements."
                />
              )}
            </div>
          </TabsContent>

          <TabsContent value="payments" className="mt-4">
            {payments && payments.length > 0 ? (
              <div className="space-y-3">
                <div className="flex justify-between text-sm px-1">
                  <span className="text-text-secondary">{payments.length} payments</span>
                  <span className="text-text-secondary">
                    Total received{" "}
                    <span className="font-semibold text-text-primary">
                      {formatCurrency(payments.reduce((sum, p) => sum + p.amount, 0))}
                    </span>
                  </span>
                </div>
                {payments.map((p) => (
                  <div key={p.id} className="flex items-center justify-between p-3 bg-surface-secondary rounded-lg">
                    <div>
                      <p className="font-medium text-text-primary">{formatCurrency(p.amount)}</p>
                      <p className="text-text-secondary text-sm">
                        {PAYMENT_METHOD_LABEL[p.method]} • {formatDate(p.paid_at)}
                        {p.note ? ` • ${p.note}` : ""}
                      </p>
                    </div>
                    <Link to={`/orders/${p.order_id}`} className="font-mono text-sm text-text-secondary hover:text-accent">
                      {p.order_no}
                    </Link>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={CreditCard}
                title="No payments recorded"
                description="Payments will appear here when orders are paid"
              />
            )}
          </TabsContent>
        </Tabs>
      </div>

      <CustomerFormDialog open={editOpen} customer={customer} onClose={() => setEditOpen(false)} />

      <MeasurementEntryDialog
        open={entryOpen}
        customerId={customer.id}
        mode={entryMode}
        measurementId={entryId}
        templateId={entryTemplateId}
        prefillFromId={entryPrefillId}
        onClose={() => {
          setEntryOpen(false);
          setEntryId(null);
        }}
      />

      <MeasurementDetailDialog
        open={!!detailId}
        measurementId={detailId}
        onClose={() => setDetailId(null)}
        onEdit={openEdit}
        onReuse={openReuse}
      />

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50">
          <div role="dialog" aria-modal="true" aria-label="Delete measurement" className="bg-surface rounded-2xl p-6 w-full max-w-md mx-4">
            <h2 className="text-text-primary font-semibold text-lg mb-2">Delete Measurement</h2>
            <p className="text-text-secondary text-sm mb-6">
              Are you sure you want to delete &ldquo;{deleteTarget.name}&rdquo;? This action cannot
              be undone.
            </p>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={confirmDelete}
                disabled={deleteMeasurement.isPending}
              >
                {deleteMeasurement.isPending ? "Deleting..." : "Delete"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50">
          <div role="dialog" aria-modal="true" aria-label="Delete customer" className="bg-surface rounded-2xl p-6 w-full max-w-md mx-4">
            <h2 className="text-text-primary font-semibold text-lg mb-2">Delete {customer.name}?</h2>
            <p className="text-text-secondary text-sm mb-6">
              They'll be removed from the customer list. Their {stats?.orders ?? 0} orders stay in the order history.
            </p>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setConfirmDeleteCustomer(false)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={removeCustomer} disabled={deleteCustomer.isPending}>
                {deleteCustomer.isPending ? "Deleting..." : "Delete Customer"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { CustomerDetail };
