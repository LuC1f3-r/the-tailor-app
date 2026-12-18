import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/shared/PageHeader";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { LoadingState } from "@/components/shared/LoadingState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CustomerFormDialog } from "@/components/customers/CustomerFormDialog";
import { useCustomers, useDeleteCustomer } from "@/hooks/useCustomers";
import { Plus, Eye, Trash2, User } from "lucide-react";
import { formatCurrency, formatDate, formatPhone } from "@/lib/formatting";
import type { CustomerListItem } from "@/types";

export function Customers() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const { data, isLoading } = useCustomers({ search, page, pageSize });
  const deleteCustomer = useDeleteCustomer();

  const [showDialog, setShowDialog] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteCustomer.mutateAsync(deleteId);
      setDeleteId(null);
    } catch (err) {
      console.error(err);
    }
  };

  const columns = [
    {
      key: "name",
      header: "NAME",
      render: (c: CustomerListItem) => (
        <Link to={`/customers/${c.id}`} className="flex items-center gap-2 font-medium text-text-primary hover:text-accent">
          <User className="w-4 h-4 text-text-muted" />
          {c.name}
        </Link>
      ),
    },
    {
      key: "phone",
      header: "PHONE",
      render: (c: CustomerListItem) => formatPhone(c.phone),
    },
    {
      key: "city",
      header: "CITY",
      render: (c: CustomerListItem) => c.city || <span className="text-text-muted">—</span>,
    },
    {
      key: "orders",
      header: "ORDERS",
      render: (c: CustomerListItem) => <span className="tabular-nums">{c.order_count}</span>,
    },
    {
      key: "lastOrder",
      header: "LAST ORDER",
      render: (c: CustomerListItem) =>
        c.last_order_date ? formatDate(c.last_order_date) : <span className="text-text-muted">—</span>,
    },
    {
      key: "pending",
      header: "PENDING",
      render: (c: CustomerListItem) =>
        c.pending > 0 ? (
          <span className="tabular-nums font-medium text-error">{formatCurrency(c.pending)}</span>
        ) : (
          <span className="text-text-muted">—</span>
        ),
    },
    {
      key: "actions",
      header: "ACTIONS",
      render: (c: CustomerListItem) => (
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`/customers/${c.id}`)}
            aria-label={`View ${c.name}`}
          >
            <Eye className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setDeleteId(c.id)}
            aria-label={`Delete ${c.name}`}
          >
            <Trash2 className="w-4 h-4 text-error" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Manage your customers and their information"
        action={
          <Button onClick={() => setShowDialog(true)}>
            <Plus className="w-4 h-4" />
            Add Customer
          </Button>
        }
      />

      <div className="flex gap-4 mb-6">
        <Input
          placeholder="Search by name or phone…"
          aria-label="Search customers"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="max-w-md"
        />
      </div>

      {isLoading ? (
        <LoadingState variant="table" />
      ) : data && data.items.length === 0 ? (
        <EmptyState
          icon={User}
          title={search ? "No matching customers" : "No customers yet"}
          description={search ? "Try adjusting your search" : "Add your first customer to get started"}
          action={
            <Button onClick={() => setShowDialog(true)}>
              <Plus className="w-4 h-4" />
              Add Customer
            </Button>
          }
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={data?.items ?? []}
            keyAccessor={(c) => c.id}
            className="rounded-lg border border-border"
          />
          {data && data.total > pageSize && (
            <div className="flex items-center justify-between mt-4">
              <span className="text-text-secondary text-sm">
                Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, data.total)} of {data.total} results
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page * pageSize >= (data?.total ?? 0)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <CustomerFormDialog
        open={showDialog}
        onClose={() => setShowDialog(false)}
        onSaved={(c) => navigate(`/customers/${c.id}`)}
      />

      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50">
          <div className="bg-surface rounded-2xl p-6 w-full max-w-md mx-4">
            <h2 className="text-text-primary font-semibold text-lg mb-2">Delete Customer</h2>
            <p className="text-text-secondary text-sm mb-6">Are you sure you want to delete this customer? This action cannot be undone.</p>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setDeleteId(null)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleDelete} disabled={deleteCustomer.isPending}>
                {deleteCustomer.isPending ? "Deleting..." : "Delete"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}