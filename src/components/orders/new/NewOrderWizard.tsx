import { useEffect, useState } from "react";
import { format } from "date-fns";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCustomers } from "@/hooks/useCustomers";
import { useTemplates } from "@/hooks/useTemplates";
import { useMeasurementsByCustomer } from "@/hooks/useMeasurements";
import { useCreateOrder } from "@/hooks/useOrders";
import { useCostDefaults } from "@/hooks/useCostDefaults";
import { cleanCostLines, defaultLinesFor } from "@/lib/costs";
import { itemDetailsPayload, type ItemDetailsValue } from "@/lib/itemDetails";
import { PAYMENT_REFERENCE_HINT } from "@/lib/payments";
import { CustomerStep } from "./CustomerStep";
import { OutfitStep } from "./OutfitStep";
import { DetailsStep } from "./DetailsStep";
import { SummaryStep } from "./SummaryStep";
import { STEP_LABEL, itemAmount, newDraftItem, type DraftItem, type WizardStep } from "./draft";
import type { Order, PaymentMethod } from "@/types";

interface NewOrderWizardProps {
  initialCustomerId?: string;
  onCreated: (order: Order) => void;
  // Called when the user leaves without saving (or after choosing not to save).
  onExit: (path?: string) => void;
}

function toDateInput(ts: number): string {
  return format(new Date(ts), "yyyy-MM-dd");
}

// Local noon, like the item dates, so a date never shifts a day across time zones.
function fromDateInput(value: string): number {
  return new Date(`${value}T12:00:00`).getTime();
}

const STEPS: WizardStep[] = [1, 2, 3, 4];

// Darzee's create flow: customer → outfits → details per outfit → summary + advance.
// Leaving part-way (Back, Cancel or any in-app link) offers to keep the work as a draft.
export function NewOrderWizard({ initialCustomerId, onCreated, onExit }: NewOrderWizardProps) {
  const { data: customersData } = useCustomers({ page: 1, pageSize: 500 });
  const { data: templates } = useTemplates();
  const { data: costDefaults } = useCostDefaults();
  const createOrder = useCreateOrder();

  const [step, setStep] = useState<WizardStep>(initialCustomerId ? 2 : 1);
  const [customerId, setCustomerId] = useState(initialCustomerId ?? "");
  const [items, setItems] = useState<DraftItem[]>([]);
  const [activeKey, setActiveKey] = useState("");
  const [orderDate, setOrderDate] = useState(toDateInput(Date.now()));
  const [deliveryDate, setDeliveryDate] = useState(toDateInput(Date.now() + 86400000 * 7));
  const [notes, setNotes] = useState("");
  const [advanceAmount, setAdvanceAmount] = useState(0);
  const [advanceMethod, setAdvanceMethod] = useState<PaymentMethod>("cash");
  const [advanceRef, setAdvanceRef] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [itemErrors, setItemErrors] = useState<Record<string, string>>({});
  const [advanceError, setAdvanceError] = useState<string | undefined>();
  // Set when the user tries to leave with unsaved work; holds where they were going.
  const [leaving, setLeaving] = useState<{ path?: string } | null>(null);

  const customers = customersData?.items ?? [];
  const customer = customers.find((c) => c.id === customerId) ?? null;
  const { data: measurements } = useMeasurementsByCustomer(customerId || null);

  const dirty = items.length > 0 || (!!customerId && customerId !== initialCustomerId);
  const canDraft = !!customerId && items.length > 0;
  const pending = createOrder.isPending;

  // A garment picked before its default costs loaded gets them once they arrive.
  useEffect(() => {
    if (!costDefaults) return;
    setItems((prev) =>
      prev.map((it) =>
        !it.costsEdited && it.costs.length === 0 ? { ...it, costs: defaultLinesFor(costDefaults, it.template_id) } : it
      )
    );
  }, [costDefaults]);

  // Browser close / reload with unsaved work.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // In-app links (navbar etc.) — BrowserRouter has no navigation blocker, so catch the click.
  useEffect(() => {
    if (!dirty) return;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.origin !== window.location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      // Installed app: routes live in the hash (#/orders); dev/browser: in the path.
      setLeaving({ path: a.hash.startsWith("#/") ? a.hash.slice(1) : a.pathname + a.search });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [dirty]);

  const updateItem = (key: string, patch: Partial<DraftItem>) => {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...patch } : it)));
    // Editing the outfit clears its "enter a price" style error until the next Next.
    if (itemErrors[key] && ("unit_price" in patch || "description" in patch)) {
      setItemErrors(({ [key]: _cleared, ...rest }) => rest);
    }
  };
  const updateDetails = (key: string, patch: Partial<ItemDetailsValue>) =>
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, details: { ...it.details, ...patch } } : it)));
  const removeItem = (key: string) => {
    const next = items.filter((it) => it.key !== key);
    setItems(next);
    if (activeKey === key) setActiveKey(next[0]?.key ?? "");
    if (next.length === 0) setStep(2);
  };

  // Ticking an outfit adds one item for it (prefilled description, making costs and the newest
  // matching measurement); unticking removes that garment's items.
  const toggleOutfit = (templateId: string) => {
    if (items.some((it) => it.template_id === templateId)) {
      const next = items.filter((it) => it.template_id !== templateId);
      setItems(next);
      if (!next.some((it) => it.key === activeKey)) setActiveKey(next[0]?.key ?? "");
      return;
    }
    const template = templates?.find((t) => t.id === templateId);
    const match = (measurements ?? [])
      .filter((m) => m.template_id === templateId)
      .sort((a, b) => b.created_at - a.created_at)[0];
    const item = newDraftItem(templateId, template?.name ?? "", defaultLinesFor(costDefaults, templateId), match?.id ?? "");
    setItems((prev) => [...prev, item]);
    if (!activeKey) setActiveKey(item.key);
  };

  const validateStep = (s: WizardStep): boolean => {
    setError(null);
    if (s === 1 && !customerId) {
      setError("Select or add a customer");
      return false;
    }
    if (s === 2 && items.length === 0) {
      setError("Select at least one outfit");
      return false;
    }
    if (s === 3) {
      const errs: Record<string, string> = {};
      for (const it of items) {
        if (!it.description.trim()) errs[it.key] = "Add a description";
        else if (!(it.unit_price > 0)) errs[it.key] = "Enter the stitching price";
      }
      setItemErrors(errs);
      if (!deliveryDate) {
        setError("Choose a delivery date");
        return false;
      }
      const firstBad = items.find((it) => errs[it.key]);
      if (firstBad) {
        setActiveKey(firstBad.key);
        setError(`${firstBad.description || "An outfit"}: ${errs[firstBad.key]}`);
        return false;
      }
    }
    return true;
  };

  const goTo = (target: WizardStep) => {
    if (target > step) {
      for (let s = step; s < target; s++) if (!validateStep(s as WizardStep)) return;
    } else {
      setError(null);
    }
    if (target === 3 && !items.some((it) => it.key === activeKey)) setActiveKey(items[0]?.key ?? "");
    setStep(target);
  };

  const save = async (asDraft: boolean): Promise<Order | null> => {
    const total = items.reduce((s, it) => s + itemAmount(it), 0);
    if (!asDraft && (advanceAmount < 0 || advanceAmount > total)) {
      setAdvanceError(advanceAmount < 0 ? "Advance can't be negative" : "Advance is more than the order total");
      return null;
    }
    setAdvanceError(undefined);
    try {
      return await createOrder.mutateAsync({
        customer_id: customerId,
        order_date: fromDateInput(orderDate || toDateInput(Date.now())),
        delivery_date: fromDateInput(deliveryDate || orderDate || toDateInput(Date.now())),
        notes: notes.trim() || undefined,
        items: items.map((it) => ({
          template_id: it.template_id,
          measurement_id: it.measurement_id || undefined,
          description: it.description.trim() || "Outfit",
          qty: it.qty,
          unit_price: Math.max(0, it.unit_price || 0),
          costs: cleanCostLines(it.costs),
          ...itemDetailsPayload(it.details),
        })),
        is_draft: asDraft || undefined,
        advance:
          advanceAmount > 0 && advanceAmount <= total
            ? {
                amount: advanceAmount,
                method: advanceMethod,
                upi_ref: PAYMENT_REFERENCE_HINT[advanceMethod] && advanceRef.trim() ? advanceRef.trim() : undefined,
              }
            : undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      return null;
    }
  };

  const finish = async () => {
    if (!validateStep(3)) return setStep(3);
    const order = await save(false);
    if (order) onCreated(order);
  };

  const saveDraft = async () => {
    const order = await save(true);
    if (order) onCreated(order);
  };

  const requestExit = () => (dirty ? setLeaving({}) : onExit());

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ol className="flex flex-wrap items-center gap-2" aria-label="Steps">
          {STEPS.map((s) => {
            const done = s < step;
            const current = s === step;
            return (
              <li key={s} className="flex items-center gap-2">
                <button
                  type="button"
                  aria-current={current ? "step" : undefined}
                  aria-label={`Step ${s}: ${STEP_LABEL[s]}`}
                  disabled={s > step}
                  onClick={() => goTo(s)}
                  className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm ${
                    current
                      ? "bg-accent text-accent-foreground font-medium"
                      : done
                        ? "bg-accent-muted text-text-primary"
                        : "bg-surface-secondary text-text-muted"
                  }`}
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full border border-current text-xs">
                    {done ? <Check className="w-3 h-3" /> : s}
                  </span>
                  {STEP_LABEL[s]}
                </button>
                {s < 4 && <span className="h-px w-4 bg-border" />}
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="ghost" onClick={requestExit} disabled={pending}>
            Cancel
          </Button>
          <Button type="button" variant="outline" onClick={saveDraft} disabled={!canDraft || pending}>
            Save as Draft
          </Button>
          {step > 1 && (
            <Button type="button" variant="secondary" onClick={() => goTo((step - 1) as WizardStep)} disabled={pending}>
              <ArrowLeft className="w-4 h-4" />
              Previous
            </Button>
          )}
          {step < 4 ? (
            <Button type="button" onClick={() => goTo((step + 1) as WizardStep)} disabled={pending}>
              Next
              <ArrowRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button type="button" onClick={finish} disabled={pending}>
              {pending ? "Saving..." : "Finish Order"}
            </Button>
          )}
        </div>
      </div>

      {error && (
        <p className="text-error text-sm" role="alert">
          {error}
        </p>
      )}

      {step === 1 && (
        <CustomerStep
          customers={customers}
          selectedId={customerId}
          onSelect={(id) => {
            setCustomerId(id);
            setError(null);
          }}
        />
      )}
      {step === 2 && (
        <OutfitStep
          templates={templates ?? []}
          selected={new Set(items.map((it) => it.template_id))}
          onToggle={toggleOutfit}
        />
      )}
      {step === 3 && (
        <DetailsStep
          items={items}
          activeKey={activeKey}
          onActivate={setActiveKey}
          onUpdate={updateItem}
          onUpdateDetails={updateDetails}
          onRemove={removeItem}
          onAddOutfit={() => goTo(2)}
          templates={templates ?? []}
          measurements={measurements ?? []}
          orderDate={orderDate}
          deliveryDate={deliveryDate}
          notes={notes}
          onOrderDate={setOrderDate}
          onDeliveryDate={setDeliveryDate}
          onNotes={setNotes}
          itemErrors={itemErrors}
        />
      )}
      {step === 4 && (
        <SummaryStep
          customer={customer}
          items={items}
          deliveryDate={deliveryDate}
          advanceAmount={advanceAmount}
          advanceMethod={advanceMethod}
          advanceRef={advanceRef}
          onAdvanceAmount={setAdvanceAmount}
          onAdvanceMethod={setAdvanceMethod}
          onAdvanceRef={setAdvanceRef}
          advanceError={advanceError}
        />
      )}

      {leaving && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50">
          <div className="bg-surface rounded-2xl p-6 w-full max-w-md mx-4" role="dialog" aria-label="Leave new order">
            <h2 className="text-text-primary font-semibold text-lg mb-2">Save this order as a draft?</h2>
            <p className="text-text-secondary text-sm mb-5">
              {canDraft
                ? "You can finish it later from the Draft tab."
                : "Nothing can be saved yet — pick a customer and at least one outfit first."}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setLeaving(null)} disabled={pending}>
                Keep Editing
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={pending}
                onClick={() => {
                  const path = leaving.path;
                  setLeaving(null);
                  onExit(path);
                }}
              >
                Leave Without Saving
              </Button>
              {canDraft && (
                <Button
                  type="button"
                  disabled={pending}
                  onClick={async () => {
                    const path = leaving.path;
                    const order = await save(true);
                    setLeaving(null);
                    // Saved: carry on to wherever they were heading (or the new draft).
                    if (order) {
                      if (path) onExit(path);
                      else onCreated(order);
                    }
                  }}
                >
                  {pending ? "Saving..." : "Save Draft"}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
