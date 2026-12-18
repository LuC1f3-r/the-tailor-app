import { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-4 mb-8 flex-wrap">
      <div>
        <h1 className="text-text-primary font-semibold text-lg">{title}</h1>
        {description && <p className="text-text-secondary text-sm mt-0.5">{description}</p>}
      </div>
      {action && <div className="flex items-center gap-3">{action}</div>}
    </div>
  );
}