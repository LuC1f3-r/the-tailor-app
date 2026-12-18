import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-transparent bg-accent text-accent-foreground hover:bg-accent-dark",
        secondary: "border-transparent bg-surface-secondary text-text-primary hover:bg-surface-tertiary",
        destructive: "border-transparent bg-error text-error-foreground hover:bg-red-600",
        outline: "text-text-primary border-border",
        success: "border-transparent bg-success-lightest text-success-darker",
        warning: "border-transparent bg-warning text-warning-foreground",
        info: "border-transparent bg-info-lightest text-info-dark",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}