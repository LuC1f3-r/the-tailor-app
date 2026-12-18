import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { buildUPILink } from "@/lib/upi";
import { formatCurrency } from "@/lib/formatting";

interface UPIQRDialogProps {
  open: boolean;
  amount: number;
  orderNo: string;
  vpa: string;
  businessName: string;
  onClose: () => void;
}

export function UPIQRDialog({ open, amount, orderNo, vpa, businessName, onClose }: UPIQRDialogProps) {
  if (!open) return null;

  const link = buildUPILink({ vpa, name: businessName, amount, note: orderNo });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50">
      <div className="bg-surface rounded-2xl p-6 w-full max-w-sm mx-4 text-center">
        <h2 className="text-text-primary font-semibold text-lg">Scan to Pay</h2>
        <p className="text-text-secondary text-sm mt-1">
          {formatCurrency(amount)} for {orderNo}
        </p>

        <div className="flex justify-center my-5 p-4 bg-white rounded-xl border border-border">
          <QRCodeSVG value={link} size={208} level="M" />
        </div>

        <p className="text-text-muted text-xs break-all">{vpa}</p>

        <div className="flex flex-col gap-2 mt-5">
          <Button asChild>
            <a href={link}>Open UPI App</a>
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
