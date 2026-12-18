import { Lock } from "lucide-react";

// Marks making-cost / profit figures as shop-only. They never reach invoices, WhatsApp or UPI.
export function InternalTag() {
  return (
    <span
      className="inline-flex items-center gap-1 text-text-muted text-xs font-normal"
      title="Only you see this. Never shown on bills or WhatsApp."
    >
      <Lock className="w-3 h-3" aria-hidden="true" />
      Internal
    </span>
  );
}
