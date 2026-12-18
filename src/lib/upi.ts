export interface UPILinkParams {
  vpa: string;
  name: string;
  amount: number;
  note?: string;
}

export function buildUPILink({ vpa, name, amount, note }: UPILinkParams): string {
  const params = new URLSearchParams({
    pa: vpa,
    pn: name,
    am: amount.toFixed(2),
    cu: "INR",
  });
  if (note) params.set("tn", note);
  return `upi://pay?${params.toString()}`;
}