import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QRCodeSVG } from "qrcode.react";
import { api, isElectron } from "@/lib/api";
import { buildInvoiceData, invoiceFileName, type InvoiceData } from "@/lib/invoice";
import type { OrderWithDetails, Settings } from "@/types";

// The UPI QR as one vector path (qrcode.react draws the dark modules as a single <path>).
function qrPath(link: string): { size: number; d: string } | null {
  const svg = renderToStaticMarkup(createElement(QRCodeSVG, { value: link, level: "M", marginSize: 5 }));
  const size = Number(/viewBox="0 0 (\d+) \d+"/.exec(svg)?.[1]);
  const paths = [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) => m[1]);
  return size && paths.length ? { size, d: paths[paths.length - 1] } : null;
}

export async function renderInvoicePdf(data: InvoiceData): Promise<Uint8Array> {
  const pdfKit = await import("@react-pdf/renderer");
  const { InvoiceDocument } = await import("@/components/invoice/InvoiceDocument");
  const qr = data.upi ? qrPath(data.upi.link) : null;
  const blob = await pdfKit.pdf(createElement(InvoiceDocument, { data, qr }) as never).toBlob();
  return new Uint8Array(await blob.arrayBuffer());
}

// Builds the bill and saves it: a Save dialog in the app, a normal download in a browser.
// Returns the saved path (app) or file name (browser); null if the user cancelled.
export async function saveInvoicePdf(order: OrderWithDetails, settings: Settings): Promise<string | null> {
  const data = buildInvoiceData(order, settings);
  const bytes = await renderInvoicePdf(data);
  const name = invoiceFileName(data);
  if (isElectron()) {
    const res = await api.files.savePdf(name, bytes);
    if (!res.success) {
      if (res.error === "cancelled") return null;
      throw new Error(res.error || "Could not save the PDF");
    }
    return res.data ?? name;
  }
  // Dev-only: lets the browser harness check the generated file.
  if (import.meta.env.DEV) (window as unknown as { __lastInvoice?: unknown }).__lastInvoice = { name, bytes, data };
  const url = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return name;
}
