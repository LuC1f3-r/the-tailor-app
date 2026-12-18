import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface Column<T> {
  key: string;
  header: string;
  render?: (item: T) => ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyAccessor: (item: T) => string;
  emptyMessage?: string;
  emptyAction?: ReactNode;
  className?: string;
  rowClassName?: (item: T) => string;
}

export function DataTable<T>({
  columns,
  data,
  keyAccessor,
  emptyMessage = "No data available",
  emptyAction,
  className,
  rowClassName,
}: DataTableProps<T>) {
  if (data.length === 0) {
    return (
      <div className={cn("rounded-lg border border-border", className)}>
        <div className="p-8 text-center">
          <p className="text-text-muted text-sm">{emptyMessage}</p>
          {emptyAction && <div className="mt-4">{emptyAction}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("rounded-lg border border-border overflow-hidden", className)}>
      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-surface-secondary">
            {columns.map((col) => (
              <th
                key={col.key}
                className={cn(
                  "text-left px-4 py-3 text-xs font-medium uppercase tracking-wider text-text-secondary border-b border-border",
                  col.className
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((item) => (
            <tr
              key={keyAccessor(item)}
              className={cn(
                "border-b border-border hover:bg-surface-secondary transition-colors",
                rowClassName?.(item)
              )}
            >
              {columns.map((col) => (
                <td key={col.key} className={cn("px-4 py-3 text-sm text-text-primary", col.className)}>
                  {col.render ? col.render(item) : (item as any)[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}