import { useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LoadingState } from "@/components/shared/LoadingState";
import { OrderStatusBadge, ORDER_STATUS_META } from "@/components/orders/OrderStatusBadge";
import { OrderItemsTable } from "@/components/orders/OrderItemsTable";
import { InternalTag } from "@/components/costs/InternalTag";
import { ProfitValue } from "@/components/costs/ProfitValue";
import { UPIQRDialog } from "@/components/orders/UPIQRDialog";
import { useOrder, useUpdateOrder, useUpdateOrderStatus, useDeleteOrder, useDeletePayment, useConfirmOrder } from "@/hooks/useOrders";
import { ReceivePaymentDialog } from "@/components/orders/ReceivePaymentDialog";
import { PAYMENT_METHOD_BADGE, PAYMENT_METHOD_LABEL } from "@/lib/payments";
import { api } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { formatCurrency, formatDate } from "@/lib/formatting";
import { ORDER_STATUSES } from "@shared/types";
import type { OrderStatus } from "@/types";
import {
  ArrowLeft,
  Download,
  Share2,
  QrCode,
  Pencil,
  Trash2,
  User,
  Info,
  IndianRupee,
  FileClock,
} from "lucide-react";

function toDateInput(ts: number): string {
  const d = new Date(ts);
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

export function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: order, isLoading } = useOrder(id ?? null);
  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const res = await api.settings.getAll();
      if (!res.success) throw new Error(res.error);
      return res.data;
    },
  });

  const updateOrder = useUpdateOrder();
  const updateStatus = useUpdateOrderStatus();
  const deleteOrder = useDeleteOrder();
  const confirmOrder = useConfirmOrder();

  const [qrOpen, setQrOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [invoiceBusy, setInvoiceBusy] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const deletePayment = useDeletePayment();

  const [editDelivery, setEditDelivery] = useState("");
  const [editNotes, setEditNotes] = useState("");

  if (isLoading) return <LoadingState variant="card" />;
  if (!order) {
    return (
      <div className="text-center py-12 text-text-secondary">
        Order not found.{" "}
        <button className="text-accent underline" onClick={() => navigate("/orders")}>
          Back to orders
        </button>
      </div>
    );
  }

  const due = order.total_amount - order.amount_paid;

  const handleDeletePayment = async (paymentId: string, amount: number) => {
    if (!window.confirm(`Delete this payment of ${formatCurrency(amount)}?`)) return;
    try {
      await deletePayment.mutateAsync(paymentId);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not delete payment");
    }
  };
  const upiVpa = settings?.upi_vpa ?? "";
  const businessName = settings?.business_name ?? order.business_name ?? "Darzi";

  const openEdit = () => {
    setEditDelivery(toDateInput(order.delivery_date));
    setEditNotes(order.notes ?? "");
    setEditOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateOrder.mutateAsync({
      id: order.id,
      input: {
        delivery_date: new Date(editDelivery).getTime(),
        notes: editNotes.trim(),
      },
    });
    setEditOpen(false);
  };

  const handleDelete = async () => {
    await deleteOrder.mutateAsync(order.id);
    navigate("/orders");
  };

  const handleStatusChange = (status: OrderStatus) => {
    updateStatus.mutate({ id: order.id, status });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={order.order_no}
        description={`Placed ${formatDate(order.order_date)}`}
        action={
          <Button variant="outline" onClick={() => navigate("/orders")}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
        }
      />

      {order.is_draft && (
        <div
          className="flex flex-wrap items-center gap-3 rounded-lg border border-warning/50 bg-warning/10 px-4 py-3 text-sm text-text-primary"
          data-testid="draft-banner"
        >
          <FileClock className="w-4 h-4 shrink-0" />
          <span>This order is a draft. It gets an order number once you confirm it.</span>
          <Button
            size="sm"
            className="ml-auto"
            disabled={confirmOrder.isPending}
            onClick={() => confirmOrder.mutate(order.id)}
          >
            {confirmOrder.isPending ? "Confirming..." : "Confirm Order"}
          </Button>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-info/40 bg-info-lightest px-4 py-3 text-sm text-info-dark">
          <Info className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
          <button className="ml-auto text-info-dark/70 hover:text-info-dark" onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div className="flex items-center gap-3">
                  <OrderStatusBadge status={order.status} />
                  <select
                    aria-label="Update order status"
                    value={order.status}
                    onChange={(e) => handleStatusChange(e.target.value as OrderStatus)}
                    className="h-9 rounded-md border border-border bg-surface px-2 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {ORDER_STATUS_META[s].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="text-sm text-text-secondary">
                  Delivery: <span className="text-text-primary font-medium">{formatDate(order.delivery_date)}</span>
                </div>
              </div>

              <OrderItemsTable
                orderId={order.id}
                customerId={order.customer_id}
                orderDeliveryDate={order.delivery_date}
                items={order.items}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-text-primary font-medium">Payments</h3>
                <Button type="button" size="sm" onClick={() => setPaymentOpen(true)}>
                  <IndianRupee className="w-4 h-4" />
                  Receive Payment
                </Button>
              </div>
              {order.payments.length > 0 ? (
                <div className="space-y-3">
                  {order.payments.map((payment) => (
                    <div
                      key={payment.id}
                      className="flex items-center justify-between p-3 bg-surface-secondary rounded-lg"
                    >
                      <div>
                        <p className="font-medium text-text-primary">{formatCurrency(payment.amount)}</p>
                        <p className="text-text-secondary text-sm">
                          {PAYMENT_METHOD_LABEL[payment.method]} • {formatDate(payment.paid_at)}
                          {payment.upi_ref ? ` • Ref ${payment.upi_ref}` : ""}
                          {payment.note ? ` • ${payment.note}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={PAYMENT_METHOD_BADGE[payment.method]}>
                          {PAYMENT_METHOD_LABEL[payment.method]}
                        </Badge>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete payment of ${formatCurrency(payment.amount)}`}
                          onClick={() => handleDeletePayment(payment.id, payment.amount)}
                        >
                          <Trash2 className="w-4 h-4 text-error" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-text-muted text-sm">No payments recorded.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardContent className="p-6 space-y-3">
              <h3 className="text-text-primary font-medium">Customer</h3>
              <Link
                to={`/customers/${order.customer_id}`}
                className="flex items-center gap-2 text-text-primary hover:text-accent"
              >
                <User className="w-4 h-4 text-text-muted" />
                {order.customer.name}
              </Link>
              <p className="text-text-secondary text-sm">{order.customer.phone}</p>
              {order.notes && (
                <div className="pt-2 border-t border-border">
                  <p className="text-text-secondary text-xs uppercase tracking-wide mb-1">Notes</p>
                  <p className="text-text-primary text-sm whitespace-pre-wrap">{order.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 space-y-4">
              <h3 className="text-text-primary font-medium">Totals</h3>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-text-secondary">Total</dt>
                  <dd className="font-medium">{formatCurrency(order.total_amount)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-text-secondary">Paid</dt>
                  <dd className="font-medium">{formatCurrency(order.amount_paid)}</dd>
                </div>
                <div className="flex justify-between border-t pt-2">
                  <dt className="text-text-secondary">Due</dt>
                  <dd className={due > 0 ? "text-error font-semibold" : due < 0 ? "text-warning font-semibold" : "text-success font-semibold"}>
                    {due > 0 ? formatCurrency(due) : due < 0 ? `Overpaid ${formatCurrency(-due)}` : "Paid in full"}
                  </dd>
                </div>
              </dl>
              <dl className="space-y-2 text-sm border-t pt-3" data-testid="order-costs">
                <div className="flex justify-between items-center">
                  <dt className="text-text-secondary inline-flex items-center gap-2">
                    Making cost <InternalTag />
                  </dt>
                  <dd className="font-medium">{formatCurrency(order.making_cost)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-text-secondary">Profit</dt>
                  <dd>
                    <ProfitValue amount={order.total_amount} makingCost={order.making_cost} showMargin />
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 space-y-3">
              <h3 className="text-text-primary font-medium">Actions</h3>
              <div className="flex flex-col gap-2">
                <Button
                  variant="outline"
                  disabled={invoiceBusy || !settings}
                  onClick={async () => {
                    setInvoiceBusy(true);
                    try {
                      // Loaded on demand: the PDF engine and fonts are large.
                      const { saveInvoicePdf } = await import("@/lib/invoicePdf");
                      const saved = await saveInvoicePdf(order, settings!);
                      if (saved) setNotice(`Invoice saved: ${saved}`);
                    } catch (err) {
                      setNotice(err instanceof Error ? err.message : "Could not create the invoice");
                    } finally {
                      setInvoiceBusy(false);
                    }
                  }}
                >
                  <Download className="w-4 h-4 mr-2" />
                  {invoiceBusy ? "Preparing PDF…" : "Download Invoice"}
                </Button>
                <Button variant="outline" asChild>
                  <a
                    href={buildWhatsAppLink(order.customer.phone, order)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Share2 className="w-4 h-4 mr-2" />
                    Share on WhatsApp
                  </a>
                </Button>
                <Button variant="outline" onClick={() => setQrOpen(true)}>
                  <QrCode className="w-4 h-4 mr-2" />
                  Show UPI QR
                </Button>
                <Button variant="outline" onClick={openEdit}>
                  <Pencil className="w-4 h-4 mr-2" />
                  Edit Order
                </Button>
                <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete Order
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <ReceivePaymentDialog
        open={paymentOpen}
        orderId={order.id}
        due={due}
        onClose={() => setPaymentOpen(false)}
      />

      <UPIQRDialog
        open={qrOpen}
        amount={due > 0 ? due : order.total_amount}
        orderNo={order.order_no}
        vpa={upiVpa}
        businessName={businessName}
        onClose={() => setQrOpen(false)}
      />

      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50">
          <div className="bg-surface rounded-2xl p-6 w-full max-w-md mx-4">
            <h2 className="text-text-primary font-semibold text-lg mb-4">Edit Order</h2>
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-text-secondary text-sm font-medium mb-1.5">Delivery Date</label>
                <Input
                  type="date"
                  aria-label="Delivery date"
                  value={editDelivery}
                  onChange={(e) => setEditDelivery(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-text-secondary text-sm font-medium mb-1.5">Notes</label>
                <textarea
                  aria-label="Notes"
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="secondary" onClick={() => setEditOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={updateOrder.isPending}>
                  {updateOrder.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50">
          <div className="bg-surface rounded-2xl p-6 w-full max-w-md mx-4">
            <h2 className="text-text-primary font-semibold text-lg mb-2">Delete order?</h2>
            <p className="text-text-secondary text-sm mb-6">
              This will remove {order.order_no} and its items. This cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleDelete} disabled={deleteOrder.isPending}>
                {deleteOrder.isPending ? "Deleting..." : "Delete Order"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
