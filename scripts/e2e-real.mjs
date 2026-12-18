// Run: npm run test:e2e  (needs the Vite dev server on :5173).
// Launches the real Darzi Electron app (renderer → preload → IPC → SQLite) against a throwaway
// userData dir, drives it through window.api + the router, and saves screenshots.
import { app, BrowserWindow } from "electron";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = process.env.SHOT_DIR || path.join(REPO, "context", "designs", "ours");
fs.mkdirSync(OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "darzi-e2e-"));
app.setPath("userData", tmp);
// Invoices save into a temp folder (no dialog), restores stage without restarting, and no
// daily backup is written anywhere outside the temp folder.
const saveDir = path.join(tmp, "saved");
const backupDir = path.join(tmp, "backups");
fs.mkdirSync(saveDir);
Object.assign(process.env, { DARZI_SAVE_DIR: saveDir, DARZI_NO_RELAUNCH: "1", DARZI_NO_AUTO_BACKUP: "1" });

const results = [];
const check = (name, cond, detail = "") => results.push(`${cond ? "PASS" : "FAIL"} | ${name}${detail ? " | " + detail : ""}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.once("browser-window-created", (_e, win) => {
  win.webContents.once("did-finish-load", async () => {
    const run = (js) => win.webContents.executeJavaScript(js, true);
    const go = async (p) => { await run(`history.pushState({}, "", "${p}"); dispatchEvent(new PopStateEvent("popstate")); 0`); await sleep(1500); };
    // capturePage can hand back the last painted frame; force a repaint and wait for it first.
    const shot = async (name) => {
      win.webContents.invalidate();
      await win.webContents.capturePage(); // throwaway: may be the previous frame, triggers a repaint
      await sleep(500);
      fs.writeFileSync(path.join(OUT, name), (await win.webContents.capturePage()).toPNG());
    };
    const text = () => run("document.body.innerText");
    try {
      win.webContents.closeDevTools();
      win.webContents.setBackgroundThrottling(false); // keep painting even when the window isn't focused
      win.setSize(1440, 900);
      await sleep(1500);
      check("renderer uses real IPC (window.api present)", await run("!!window.api"));

      const missingPreload = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
      try {
        missingPreload.webContents.setBackgroundThrottling(false);
        await missingPreload.loadURL(win.webContents.getURL());
        let blocked = false;
        for (let attempt = 0; attempt < 20 && !blocked; attempt++) {
          blocked = await missingPreload.webContents.executeJavaScript(
            "Boolean(!window.api && document.querySelector('[role=alert]')?.textContent.includes('local data') && !document.querySelector('nav'))"
          );
          if (!blocked) await sleep(100);
        }
        check("missing preload shows a startup error instead of demo data", blocked);
      } finally {
        missingPreload.destroy();
      }

      const setup = await run(`(async () => {
        const c1 = await window.api.customers.create({ name: "Sajid Maniyar", phone: "9000000011" });
        const c2 = await window.api.customers.create({ name: "Basavaraj Patil", phone: "9000000012" });
        const t = (await window.api.templates.list()).data;
        const shirt = t.find(x => x.name === "Men's Shirt"), pant = t.find(x => x.name === "Men's Pant / Trouser"), kurta = t.find(x => x.name === "Kurta (Men)");
        const day = 86400000, now = Date.now();
        const o1 = await window.api.orders.create({ customer_id: c1.data.id, order_date: now, delivery_date: now + 7*day, notes: "Cotton, half sleeve",
          items: [{ template_id: shirt.id, description: "Shirt - cotton", qty: 2, unit_price: 550 }, { template_id: pant.id, description: "Pant - formal", qty: 1, unit_price: 750 }] });
        const o2 = await window.api.orders.create({ customer_id: c2.data.id, order_date: now - 10*day, delivery_date: now - 2*day,
          items: [{ template_id: kurta.id, description: "Kurta - linen", qty: 1, unit_price: 1100 }],
          advance: { amount: 300, method: "bank", upi_ref: "UTR-ADV" } });
        const pay = await window.api.payments.create({ order_id: o1.data.id, amount: 1000, method: "cash", paid_at: now, note: "Advance" });
        const st = await window.api.orders.updateStatus(o1.data.id, "stitching");
        return { o1: o1.success ? o1.data : o1.error, o2: o2.success ? o2.data : o2.error, pay: pay.success, st: st.success };
      })()`);
      check("create order via real IPC", typeof setup.o1 === "object", JSON.stringify(setup.o1).slice(0, 80));
      check("second order", typeof setup.o2 === "object");
      check("advance saved with order (bank)", setup.o2.amount_paid === 300, `paid=${setup.o2.amount_paid}`);
      check("order total", setup.o1.total_amount === 1850, `total=${setup.o1.total_amount}`);
      check("making cost from seeded defaults (2×₹220 + ₹260)", setup.o1.making_cost === 700, `cost=${setup.o1.making_cost}`);
      const defaults = await run("window.api.costDefaults.list().then(r => r.data.length)");
      check("cost defaults seeded in real DB", defaults > 0, `lines=${defaults}`);
      check("payment via real IPC", setup.pay);
      check("status via real IPC", setup.st);

      await go("/orders");
      const listText = await text();
      // innerText follows CSS text-transform, and table headers are uppercase.
      check("orders list shows Making Cost + Profit", /making cost/i.test(await text()) && (await text()).includes("₹1,150"));
      check("orders page lists real orders", listText.includes(setup.o1.order_no) && listText.includes("Sajid Maniyar") && listText.includes("Basavaraj Patil"));
      await run(`document.querySelector('[aria-label="Show items of order ${setup.o1.order_no}"]').click(); 0`);
      await sleep(600);
      check("orders list: tab counts from SQLite", /Active \(2\)/.test(await text()) && /Past Due \(1\)/.test(await text()));
      check("orders list: expanded row shows outfits", (await text()).includes("Shirt - cotton") && (await text()).includes("Pant - formal"));
      await shot("ours-orders-list.png");

      await go(`/orders/${setup.o1.id}`);
      await sleep(500);
      const detailText = await text();
      check("order detail shows items", detailText.includes("Shirt - cotton") && detailText.includes("Pant - formal"));
      check("order detail shows paid + due", detailText.includes("1,000") && detailText.includes("850"));
      check("order detail shows making cost ₹700 + profit ₹1,150", detailText.includes("Making cost") && detailText.includes("₹700") && detailText.includes("₹1,150"));
      const wa = await run(`decodeURIComponent(document.querySelector('a[href*="wa.me"]').getAttribute("href"))`);
      check("WhatsApp text has no cost/profit", !/making|profit|internal/i.test(wa) && !wa.includes("700"));
      await shot("ours-order-detail.png");

      // Receive the balance through the real dialog
      await run(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Receive Payment").click(); 0`);
      await sleep(500);
      const prefill = await run(`document.querySelector('input[aria-label="Payment amount"]').value`);
      check("receive payment prefilled with due (₹850)", prefill === "850", prefill);
      await run(`document.querySelector('input[name="payment-method"][value="upi"]').click(); 0`);
      await sleep(200);
      await run(`(() => { const el = document.querySelector('input[aria-label="Payment reference"]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, "UPI-BAL-9");
        el.dispatchEvent(new Event("input", { bubbles: true }));
        [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Save Payment").click(); return 0; })()`);
      await sleep(1500);
      const paidNow = await run(`window.api.orders.get("${setup.o1.id}").then((r) => r.data.amount_paid)`);
      check("payment saved to SQLite via dialog", paidNow === 1850, `paid=${paidNow}`);
      check("detail shows Paid in full", (await text()).includes("Paid in full"));
      await shot("ours-order-detail-paid.png");

      await go(`/customers/${setup.o1.customer_id}`);
      await run(`(() => { const t = [...document.querySelectorAll('[role="tab"]')].find((x) => x.textContent.trim() === "Payments");
        t.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 })); t.click(); return 0; })()`);
      await sleep(800);
      const custText = await text();
      check("customer payments tab: advance + balance", custText.includes("Total received") && custText.includes("₹1,850"));
      await shot("ours-customer-payments.png");

      // Persisted across a reload (data is in SQLite, not renderer memory)
      win.webContents.reload();
      await sleep(2500);
      await go("/orders");
      check("orders survive reload", (await text()).includes(setup.o1.order_no));

      // New Order form through the real UI
      await go("/orders/new");
      await run(`document.querySelector('[aria-label="Select customer Sajid Maniyar"]').click(); 0`);
      await sleep(300);
      await run(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Next").click(); 0`);
      await sleep(600);
      await run(`document.querySelector('[aria-label="Outfit Kurta Pajama (Men)"]').click(); document.querySelector('[aria-label="Outfit Pajama"]').click(); 0`);
      await sleep(400);
      check("new order wizard: outfit picker", (await text()).includes("2 selected"));
      await shot("ours-new-order.png");

      // Phase 5: Darzee order details through the real backend
      const p5 = await run(`(async () => {
        const t = (await window.api.templates.list()).data;
        const suit = t.find(x => x.name === "Suit (2-Piece)"), pajama = t.find(x => x.name === "Pajama");
        const c = (await window.api.customers.list({ page: 1, pageSize: 5 })).data.items[0];
        const day = 86400000, now = Date.now();
        const o = await window.api.orders.create({ customer_id: c.id, order_date: now, delivery_date: now + 14*day, is_draft: true,
          items: [
            { template_id: suit.id, description: "Wedding suit - navy", qty: 1, unit_price: 9000, is_priority: true, trial_date: now + 5*day,
              stitch_options: { "jacket.lapel": "Peak", "jacket.buttons": "Two", "pant.pleats": "Single Pleat" },
              special_instructions: "Slim fit, functional sleeve buttons", charges: [{ label: "Silk lining", amount: 800 }, { label: "Urgent", amount: 500 }] },
            { template_id: pajama.id, description: "Pajama - alteration", qty: 1, unit_price: 150, work_type: "alteration", costs: [], delivery_date: now + 3*day },
          ] });
        if (!o.success) return { error: o.error };
        const d = (await window.api.orders.get(o.data.id)).data;
        return { garments: t.length, order: o.data, items: d.items };
      })()`);
      check("real DB has the 5 new garments (24 total)", p5.garments === 24, `count=${p5.garments}`);
      check("draft order created via IPC", p5.order?.is_draft === true && p5.order.order_no.startsWith("DRAFT-"), p5.error || p5.order?.order_no);
      check("item total includes charges (₹9,000 + ₹1,300)", p5.items?.[0].amount === 10300 && p5.order.total_amount === 10450, `total=${p5.order?.total_amount}`);
      check("stitch options + details saved in SQLite", p5.items?.[0].stitch_options["jacket.lapel"] === "Peak" && p5.items[0].is_priority === true
        && p5.items[1].work_type === "alteration" && p5.items[0].charges.length === 2);
      await go(`/orders/${p5.order.id}`);
      await sleep(500);
      const p5Text = await text();
      check("detail shows draft banner + piece-wise options", p5Text.includes("This order is a draft") && p5Text.includes("Jacket lapel: Peak") && p5Text.includes("Pant pleats: Single Pleat"));
      await shot("ours-order-item-details.png");
      await run(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Confirm Order").click(); 0`);
      await sleep(1200);
      const confirmed = await run(`window.api.orders.get("${p5.order.id}").then((r) => r.data)`);
      check("confirm via UI assigns ORD- number", confirmed.is_draft === false && /^ORD-\d{4}-\d{4}$/.test(confirmed.order_no), confirmed.order_no);
      const sync = await run(`(async () => {
        const [a, b] = (await window.api.orders.get("${p5.order.id}")).data.items;
        await window.api.orderItems.updateStatus(a.id, "finishing");
        await window.api.orderItems.updateStatus(b.id, "ready");
        return (await window.api.orders.get("${p5.order.id}")).data.status;
      })()`);
      check("order status follows slowest item", sync === "finishing", sync);

      // Phase 7: dashboard on real SQLite (this month: o1 ₹1,850 + the confirmed suit order ₹10,450)
      await go("/dashboard");
      await sleep(800);
      const month = await run(`document.querySelector('input[aria-label="Dashboard month"]').value`);
      const dash = await run(`window.api.dashboard.summary("${month}").then((r) => r.data)`);
      // o1 (₹1,850 / cost ₹700) and the suit order (₹10,450 / ₹2,520) are booked today; o2 (₹1,100 / ₹250)
      // was booked 10 days ago, so it only counts when that is still this month.
      const o2ThisMonth = new Date(setup.o2.order_date).getMonth() === new Date().getMonth();
      const wantSales = 1850 + 10450 + (o2ThisMonth ? 1100 : 0);
      const wantCost = 700 + 2520 + (o2ThisMonth ? 250 : 0);
      check("dashboard: sales from SQLite", dash.kpis.total_sales === wantSales, `sales=${dash.kpis.total_sales} want=${wantSales}`);
      check("dashboard: making cost + profit", dash.kpis.making_cost === wantCost && dash.kpis.profit === wantSales - wantCost, `cost=${dash.kpis.making_cost}`);
      const dashText = await text();
      const inr = (n) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
      check("dashboard: tiles show sales and margin", dashText.includes(inr(wantSales)) && dashText.includes(`${dash.kpis.margin}% margin`));
      await shot("ours-dashboard.png");

      await go("/settings");
      await run(`document.querySelector('[data-testid^="cost-default-"]').scrollIntoView({ block: "start" }); window.scrollBy(0, -140); 0`);
      await sleep(300);
      check("settings shows Making Costs", (await text()).includes("Making Costs"));
      await shot("ours-settings-making-costs.png");
      const settings = await run(`(async () => { const r = await window.api.settings.set("business_name", "Maniyar Tailors"); const g = await window.api.settings.getAll(); return r.success && g.data.business_name; })()`);
      check("settings:set persists", settings === "Maniyar Tailors", String(settings));

      // ---- Phase 9: invoice PDF, backup & restore ----
      const { execFileSync } = await import("child_process");
      await run(`window.api.settings.set("upi_vpa", "maniyar@okaxis").then(() => window.api.settings.set("business_phone", "98450 12345"))`);
      win.webContents.reload();
      await sleep(2500);
      await go(`/orders/${setup.o2.id}`);
      const o2 = await run(`window.api.orders.get("${setup.o2.id}").then((r) => r.data)`);
      await run(`[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Download Invoice")).click(); 0`);
      let pdfName = null;
      for (let i = 0; i < 40 && !pdfName; i++) { await sleep(250); pdfName = fs.readdirSync(saveDir).find((f) => f.endsWith(".pdf")) ?? null; }
      check("p9 invoice: Download Invoice saves a PDF", !!pdfName && fs.readFileSync(path.join(saveDir, pdfName)).subarray(0, 5).toString() === "%PDF-", pdfName ?? "none");
      if (pdfName) {
        const pdfText = execFileSync("swift", [path.join(REPO, "scripts", "pdf-text.swift"), path.join(saveDir, pdfName)]).toString();
        const due = o2.total_amount - o2.amount_paid;
        check("p9 invoice: totals, paid, balance", pdfText.includes(o2.total_amount.toFixed(1)) && pdfText.includes("98450 12345")
          && pdfText.includes("Balance Due"), pdfText.replace(/\s+/g, " ").slice(0, 160));
        const costWords = o2.items.flatMap((it) => it.costs.map((c) => c.label)).filter((l) => l.length > 3);
        check("p9 invoice: no making cost, cost lines or profit", !/making cost|profit|internal/i.test(pdfText)
          && costWords.every((w) => !pdfText.includes(w)), costWords.join(","));
        const qr = execFileSync("swift", [path.join(REPO, "scripts", "qr-decode.swift"), path.join(saveDir, pdfName)]).toString().trim();
        check("p9 invoice: QR only while something is due", due > 0 ? qr.includes(`am=${due.toFixed(2)}`) : qr === "", qr || "(no QR)");
      }

      await run(`window.api.backup.setFolder(${JSON.stringify(backupDir)})`);
      await go("/settings");
      win.webContents.reload();
      await sleep(2500);
      check("p9 backup: folder shown", (await run(`document.querySelector('[data-testid="backup-folder"]').textContent`)) === backupDir);
      await run(`[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Backup Now")).click(); 0`);
      await sleep(1500);
      const files = fs.readdirSync(backupDir).filter((f) => f.endsWith(".db.gz"));
      check("p9 backup: Backup Now writes a .db.gz", files.length === 1 && (await text()).includes("Backup saved"), files.join(","));
      check("p9 backup: listed under Recent backups", await run(`document.querySelectorAll('[data-testid="backup-list"] li').length`) === 1);
      await shot("ours-settings-backup.png");
      await run(`document.querySelector('[aria-label^="Restore backup from"]').click(); 0`);
      await sleep(1000);
      const counts = await run(`Promise.all([window.api.customers.list({ page: 1, pageSize: 100 }), window.api.orders.list({ page: 1, pageSize: 100 })]).then(([c, o]) => [c.data.total, o.data.total])`);
      const summary = await run(`document.querySelector('[data-testid="restore-summary"]')?.textContent || ""`);
      check("p9 restore: confirm shows what's in the backup", summary.includes(`${counts[0]} customers`) && summary.includes(`${counts[1]} orders`), summary);
      await run(`[...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.includes("Restore and Restart")).click(); 0`);
      await sleep(1500);
      check("p9 restore: staged for next launch + safety backup first", fs.existsSync(path.join(tmp, "darzi.db.restore"))
        && fs.readdirSync(backupDir).some((f) => f.endsWith("-before-restore.db.gz")));
      fs.rmSync(path.join(tmp, "darzi.db.restore"), { force: true });

      // ---- Phase 8: customer profile, form fields, measurements by outfit ----
      const cid = setup.o1.customer_id;
      const upd = await run(`window.api.customers.update("${cid}", { dob: new Date(1990, 2, 5, 12).getTime(), gender: "male",
        address: "Shop 4, Maruti Galli", city: "Belagavi", state: "Karnataka", postal_code: "590002" }).then((r) => r.success && r.data)`);
      check("p8: customer fields saved to SQLite", upd && upd.city === "Belagavi" && upd.gender === "male" && upd.postal_code === "590002");
      const stats = await run(`window.api.customers.stats("${cid}").then((r) => r.data)`);
      const ord = await run(`window.api.orders.list({ customerId: "${cid}", page: 1, pageSize: 50 }).then((r) => r.data.items.filter((o) => !o.is_draft && o.status !== "cancelled"))`);
      const sumOf = (f) => Math.round(ord.reduce((t, o) => t + f(o), 0));
      check("p8: profile stats match orders", stats.orders === ord.length && Math.round(stats.revenue) === sumOf((o) => o.total_amount)
        && Math.round(stats.making_cost) === sumOf((o) => o.making_cost) && Math.round(stats.profit) === sumOf((o) => o.total_amount - o.making_cost),
        JSON.stringify(stats));
      // Written straight through window.api (no React Query invalidation), so reload to drop the cache.
      win.webContents.reload();
      await sleep(2500);
      await go(`/customers/${cid}`);
      const prof = await text();
      check("p8: profile shows birthday, address, profit", prof.includes("5 March 1990") && prof.includes("Belagavi, Karnataka 590002")
        && prof.includes(inr(stats.profit)) && prof.includes("Making cost"));
      await shot("ours-customer-profile.png");

      // A slip photo + values through the real IPC (photo stored in SQLite), then the outfit dialog.
      const kp = await run(`(async () => {
        const t = (await window.api.templates.list()).data.find((x) => x.name === "Kurta Pajama (Men)");
        const f = (await window.api.templates.getFields(t.id)).data;
        const c = document.createElement("canvas"); c.width = 40; c.height = 30;
        const photo = c.toDataURL("image/jpeg", 0.8);
        const m = await window.api.measurements.create({ customer_id: "${cid}", template_id: t.id, name: "Wedding kurta", photo,
          values: f.map((x, i) => ({ field_id: x.id, value: 20 + i })) });
        const back = await window.api.measurements.get(m.data.id);
        return { ok: m.success, photo: back.data.photo === photo, n: back.data.values.length, fields: f.length };
      })()`);
      check("p8: measurement with slip photo saved", kp.ok && kp.photo && kp.n === kp.fields, JSON.stringify(kp));
      win.webContents.reload();
      await sleep(2500);
      await go(`/customers/${cid}?view=measurements`);
      await run(`document.querySelector('[aria-label="Measure Kurta Pajama (Men)"]').click(); 0`);
      await sleep(1200);
      const dlg = await run(`(() => ({ top: document.querySelectorAll('[data-testid="measurement-section-top"] input').length,
        bottom: document.querySelectorAll('[data-testid="measurement-section-bottom"] input').length,
        filled: [...document.querySelectorAll('[role="dialog"] input[type="number"]')].filter((i) => i.value !== "").length,
        photo: !!document.querySelector('[data-testid="measurement-photo-preview"]') }))()`);
      // A new record starts from the last values; the old slip photo stays with the old record.
      check("p8: outfit dialog prefilled, Top/Bottom", dlg.top === 9 && dlg.bottom === 5 && dlg.filled === 14 && !dlg.photo, JSON.stringify(dlg));
      await shot("ours-measurement-kurta-pajama.png");
      await run(`[...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.trim() === "Cancel").click(); 0`);
    } catch (e) {
      results.push(`ERROR | ${e.stack}`);
    }
    console.log("\n" + results.join("\n"));
    const fail = results.filter((r) => !r.startsWith("PASS")).length;
    console.log(`PASS=${results.length - fail} FAIL=${fail}`);
    fs.rmSync(tmp, { recursive: true, force: true });
    app.exit(fail ? 1 : 0);
  });
});

await import(`${REPO}/dist/electron/electron/main.js`);
