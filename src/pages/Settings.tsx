import { useState, useEffect, useRef } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { imageFileToDataUrl } from "@/lib/photo";
import { getInvoiceLogo } from "@/lib/invoice";
import { api } from "@/lib/api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CostDefaultsSection } from "@/components/costs/CostDefaultsSection";
import { BackupSection } from "@/components/settings/BackupSection";
import type { Settings as SettingsData } from "@/types";

type ShopKey = "business_name" | "business_phone" | "business_address" | "upi_vpa";

const SHOP_FIELDS: Array<{ key: ShopKey; label: string; placeholder: string; help: string }> = [
  { key: "business_name", label: "Shop name", placeholder: "e.g. Maniyar Tailors", help: "Top of every invoice and WhatsApp message" },
  { key: "business_phone", label: "Shop phone", placeholder: "e.g. 98450 12345", help: "Printed on invoices" },
  { key: "business_address", label: "Shop address", placeholder: "e.g. Shop 12, Khade Bazar, Belagavi", help: "Printed on invoices" },
  { key: "upi_vpa", label: "UPI ID", placeholder: "9876543210@upi", help: "For the Scan-to-pay QR on invoices and the UPI QR on orders" },
];

export function Settings() {
  const queryClient = useQueryClient();
  const [shop, setShop] = useState<Record<ShopKey, string>>({ business_name: "", business_phone: "", business_address: "", upi_vpa: "" });
  const [theme, setTheme] = useState<"light" | "dark" | "system">("system");
  const [terms, setTerms] = useState("");
  const [logoError, setLogoError] = useState<string | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);

  // Load settings
  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const res = await api.settings.getAll();
      if (!res.success) throw new Error(res.error);
      return res.data as SettingsData;
    },
  });

  useEffect(() => {
    if (settings) {
      setShop({
        business_name: settings.business_name || "",
        business_phone: settings.business_phone || "",
        business_address: settings.business_address || "",
        upi_vpa: settings.upi_vpa || "",
      });
      setTheme(settings.theme || "system");
      setTerms(settings.invoice_terms || "");
    }
  }, [settings]);

  // Saved when the box loses focus, not on every keystroke.
  const saveSetting = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) => api.settings.set(key, value),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings"] }),
  });

  // Logos are shrunk to 400px so the setting (and every invoice) stays small.
  const pickLogo = async (file: File | undefined) => {
    if (!file) return;
    setLogoError(null);
    try {
      const dataUrl = await imageFileToDataUrl(file, 400, 0.9);
      const res = await api.settings.set("shop_logo", dataUrl);
      if (!res.success) throw new Error(res.error);
      queryClient.invalidateQueries({ queryKey: ["settings"] });
    } catch (e) {
      setLogoError(e instanceof Error ? e.message : "Could not use that image");
    } finally {
      if (logoInput.current) logoInput.current.value = "";
    }
  };

  const saveTheme = useMutation({
    mutationFn: (t: "light" | "dark" | "system") => api.settings.set("theme", t),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings"] }),
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Configure your Darzi app" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <BackupSection />

        <Card>
          <CardHeader>
            <CardTitle>Shop & Invoice</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {SHOP_FIELDS.map((f) => (
              <div key={f.key}>
                <label htmlFor={`setting-${f.key}`} className="block text-text-secondary text-sm font-medium mb-1.5">{f.label}</label>
                <Input
                  id={`setting-${f.key}`}
                  value={shop[f.key]}
                  onChange={(e) => setShop((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  onBlur={(e) => {
                    const value = e.target.value.trim();
                    if (value !== (settings?.[f.key] ?? "")) saveSetting.mutate({ key: f.key, value });
                  }}
                  placeholder={f.placeholder}
                />
                <p className="text-text-muted text-xs mt-1">{f.help}</p>
              </div>
            ))}

            <div>
              <label htmlFor="setting-invoice_terms" className="block text-text-secondary text-sm font-medium mb-1.5">Invoice terms</label>
              <textarea
                id="setting-invoice_terms"
                rows={4}
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                onBlur={(e) => {
                  const value = e.target.value.trim();
                  if (value !== (settings?.invoice_terms ?? "")) saveSetting.mutate({ key: "invoice_terms", value });
                }}
                placeholder={"Collect clothes within 3 months of delivery\nFriday holiday"}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
              <p className="text-text-muted text-xs mt-1">One per line. Printed under "Thank you for your business" on every invoice.</p>
            </div>

            <div>
              <span className="block text-text-secondary text-sm font-medium mb-1.5">Shop logo</span>
              <input ref={logoInput} type="file" accept="image/png,image/jpeg" className="hidden" aria-label="Shop logo file"
                onChange={(e) => pickLogo(e.target.files?.[0])} />
              <div className="flex items-center gap-3">
                <img src={getInvoiceLogo(settings?.shop_logo)} alt="Invoice logo" data-testid="shop-logo-preview"
                  className="h-14 w-14 rounded-full border border-border bg-white object-contain" />
                <Button type="button" variant="outline" size="sm" onClick={() => logoInput.current?.click()}>
                  Change
                </Button>
                {settings?.shop_logo && (
                  <Button type="button" variant="ghost" size="sm" className="text-error hover:text-error"
                    onClick={() => saveSetting.mutate({ key: "shop_logo", value: "" })}>
                    Use default
                  </Button>
                )}
              </div>
              <p className="text-text-muted text-xs mt-1">The Modern Tailors logo appears on every invoice unless you upload a replacement.</p>
              {logoError && <p className="text-error text-xs mt-1">{logoError}</p>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
          </CardHeader>
          <CardContent>
            <div>
              <label className="block text-text-secondary text-sm font-medium mb-1.5">Theme</label>
              <div className="flex gap-4">
                {(["light", "dark", "system"] as const).map((t) => (
                  <label key={t} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="theme"
                      value={t}
                      checked={theme === t}
                      onChange={() => {
                        setTheme(t);
                        saveTheme.mutate(t);
                      }}
                      className="w-4 h-4 text-accent border-border focus:ring-accent"
                    />
                    <span className="capitalize text-text-primary">{t}</span>
                  </label>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>About</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between">
              <span className="text-text-secondary">Version</span>
              <span className="text-text-primary font-mono">1.0.0</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">Data Location</span>
              <span className="text-text-primary font-mono text-xs">{/* app.getPath('userData') */ "~/Library/Application Support/Darzi"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">Database</span>
              <span className="text-text-primary font-mono text-xs">darzi.db (SQLite)</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <CostDefaultsSection />
    </div>
  );
}
