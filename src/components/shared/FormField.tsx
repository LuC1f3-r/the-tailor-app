import { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Controller, ControllerRenderProps, FieldPath, FieldValues, UseFormReturn } from "react-hook-form";

interface FormFieldProps<T extends FieldValues> {
  label: string;
  name: FieldPath<T>;
  description?: string;
  error?: string;
  children?: (field: ControllerRenderProps<T, FieldPath<T>> & { error?: string }) => ReactNode;
  className?: string;
  control: UseFormReturn<T>["control"];
  rules?: any;
  disabled?: boolean;
  placeholder?: string;
  type?: "text" | "email" | "number" | "tel" | "password";
}

export function FormField<T extends FieldValues>({
  label,
  name,
  description,
  error,
  children,
  className,
  control,
  rules,
  disabled,
  placeholder,
  type = "text",
}: FormFieldProps<T>) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={name}>{label}</Label>
      {children ? (
        <Controller
          name={name}
          control={control}
          rules={rules}
          render={({ field }) => <>{children({ ...field, error })}</>}
        />
      ) : (
        <>
          <Controller
            name={name}
            control={control}
            rules={rules}
            render={({ field }) => (
              <Input
                id={name}
                {...field}
                type={type}
                placeholder={placeholder}
                disabled={disabled}
                className={cn(
                  "focus:ring-accent focus:border-accent",
                  error && "border-error focus:ring-error focus:border-error"
                )}
                aria-invalid={error ? "true" : "false"}
                aria-describedby={error ? `${name}-error` : description ? `${name}-description` : undefined}
              />
            )}
          />
          {description && !error && (
            <p id={`${name}-description`} className="text-text-muted text-xs">
              {description}
            </p>
          )}
          {error && (
            <p id={`${name}-error`} className="text-error text-xs" role="alert">
              {error}
            </p>
          )}
        </>
      )}
    </div>
  );
}