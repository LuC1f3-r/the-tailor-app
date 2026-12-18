import { useNavigate, useSearchParams } from "react-router-dom";
import { PageHeader } from "@/components/shared/PageHeader";
import { NewOrderWizard } from "@/components/orders/new/NewOrderWizard";

export function NewOrder() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialCustomerId = searchParams.get("customer") ?? undefined;

  return (
    <div className="space-y-6">
      <PageHeader title="New Order" description="Customer → outfits → details → summary" />
      <NewOrderWizard
        initialCustomerId={initialCustomerId}
        onCreated={(order) => navigate(`/orders/${order.id}`)}
        onExit={(path) => navigate(path ?? "/orders")}
      />
    </div>
  );
}
