import { Link, useSearchParams } from "react-router-dom";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { OrdersBrowser } from "@/components/orders/OrdersBrowser";
import { ORDER_TABS } from "@shared/types";
import type { OrderTab } from "@/types";
import { Plus } from "lucide-react";

export { ORDER_TAB_LABEL } from "@/components/orders/OrdersBrowser";

export function Orders() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab") as OrderTab | null;
  const tab: OrderTab = tabParam && ORDER_TABS.includes(tabParam) ? tabParam : "active";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders"
        description="Manage and track all orders"
        action={
          <Button asChild>
            <Link to="/orders/new">
              <Plus className="w-4 h-4 mr-2" />
              New Order
            </Link>
          </Button>
        }
      />
      <OrdersBrowser
        tab={tab}
        onTabChange={(next) => setSearchParams(next === "active" ? {} : { tab: next }, { replace: true })}
        newOrderHref="/orders/new"
      />
    </div>
  );
}
