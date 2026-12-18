// Smoke test for the INSTALLED build (not the dev server): launches the packaged app on a
// throwaway data folder, drives it over the DevTools protocol and checks it really works from
// file:// — tables created from the bundled migrations, hash routes, IPC, invoice PDF, backup.
// Run: node --experimental-websocket scripts/smoke-packaged.mjs [path/to/Darzi.app]
import { spawn, execFileSync } from "child_process";
import { once } from "events";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP = process.argv[2] || path.join(REPO, "release", "mac-arm64", "Darzi.app");
const BIN = path.join(APP, "Contents", "MacOS", "Darzi");
const SHOTS = process.env.SHOT_DIR || path.join(REPO, "context", "designs", "ours");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "darzi-packaged-"));
const saveDir = path.join(tmp, "saved");
const backupDir = path.join(tmp, "backups");
fs.mkdirSync(saveDir);
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const check = (name, cond, detail = "") => results.push(`${cond ? "PASS" : "FAIL"} | ${name}${detail ? " | " + detail : ""}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = 9333;

let log = "";
function launch() {
  const child = spawn(BIN, [`--remote-debugging-port=${PORT}`], {
    env: { ...process.env, DARZI_USER_DATA: tmp, DARZI_SAVE_DIR: saveDir, DARZI_NO_AUTO_BACKUP: "1", DARZI_NO_RELAUNCH: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  return child;
}

async function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null || !child.pid) return;
  const exited = once(child, "exit");
  child.kill();
  await exited;
}

async function waitForPdf(orderNo) {
  for (let i = 0; i < 40; i++) {
    const pdf = fs.readdirSync(saveDir).find((f) => f.startsWith(`Invoice-${orderNo}-`) && f.endsWith(".pdf"));
    if (pdf) return path.join(saveDir, pdf);
    await sleep(250);
  }
  return null;
}

let child = launch();

async function page() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      const p = list.find((t) => t.type === "page" && t.url.startsWith("file:"));
      if (p) return p;
    } catch {}
    await sleep(500);
  }
  throw new Error("app window never appeared\n" + log);
}

try {
  const target = await page();
  check("loads index.html from file:// (packaged renderer)", target.url.includes("/renderer/index.html"), target.url);
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) pending.get(msg.id)(msg);
  };
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const n = ++id;
      pending.set(n, resolve);
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const run = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || "eval failed");
    return r.result?.result?.value;
  };
  const go = async (hash) => { await run(`location.hash = "${hash}"; 0`); await sleep(1200); };
  const shot = async (name) => {
    const r = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(SHOTS, name), Buffer.from(r.result.data, "base64"));
  };

  await sleep(2500);
  check("dashboard renders", (await run("document.body.innerText")).includes("Dashboard"));
  check("real IPC (window.api)", await run("!!window.api && typeof window.api.backup.inspect === 'function'"));

  const setup = await run(`(async () => {
    const c = await window.api.customers.create({ name: "Smoke Test", phone: "9000000999", city: "Belagavi" });
    const t = (await window.api.templates.list()).data;
    const suit = t.find((x) => x.name === "Suit (2-Piece)");
    const o = await window.api.orders.create({ customer_id: c.data.id, order_date: Date.now(), delivery_date: Date.now() + 7 * 864e5,
      items: [{ template_id: suit.id, description: "Men's Suit", qty: 1, unit_price: 4000, costs: [{ category: "labour", label: "Karigar", amount: 180 }] }],
      advance: { amount: 500, method: "cash" } });
    await window.api.settings.set("upi_vpa", "maniyar@okaxis");
    await window.api.settings.set("business_name", "Modern Tailors");
    await window.api.settings.set("business_address", ${JSON.stringify("Hotel Tourist Complex, M. G. Road\nVijayapura, Karnataka, India, 586101")});
    await window.api.settings.set("business_phone", "9000000888");
    await window.api.settings.set("invoice_terms", ${JSON.stringify([
      "Please bring this invoice when collecting your garments.",
      "The delivery date is subject to normal conditions.",
      "Contact the shop if you need to reschedule collection.",
      "Measurements are taken from 10 am to 2 pm and 4 pm to 9 pm.",
      "Friday holiday.",
      "Thank you for visiting.",
    ].join("\n"))});
    return { templates: t.length, customer: c.success, order: o.success && o.data, error: o.error, templateId: suit.id };
  })()`);
  check("migrations ran: built-in + added garments seeded", setup.templates === 24, `templates=${setup.templates}`);
  check("customer + order saved to SQLite", setup.customer && !!setup.order, setup.error || "");

  await go("#/customers");
  check("hash route /customers", (await run("location.hash")) === "#/customers" && (await run("document.body.innerText")).includes("Smoke Test"));
  await go(`#/orders/${setup.order.id}`);
  check("hash route to order detail", (await run("document.body.innerText")).includes(setup.order.order_no));

  await run(`[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Download Invoice")).click(); 0`);
  const full = await waitForPdf(setup.order.order_no);
  check("invoice PDF saved from the installed app", !!full, full ? path.basename(full) : "none");
  if (full) {
    check("PDF header", fs.readFileSync(full).subarray(0, 5).toString() === "%PDF-");
    const text = execFileSync("swift", [path.join(REPO, "scripts", "pdf-text.swift"), full]).toString();
    check("invoice uses the reference layout and decimal amounts", text.includes("MODERN TAILORS") && text.includes("Smoke Test")
      && text.includes("Stitching Cost 1 x 4000.0 = 4000.0") && text.includes("Advance (if any)") && text.includes("Balance Due")
      && text.includes("3500.0") && text.includes("Please bring this invoice"), text.replace(/\s+/g, " ").slice(0, 200));
    const pdfSource = fs.readFileSync(full).toString("latin1");
    check("the default invoice embeds the original 640 × 640 logo", /\/Subtype \/Image[\s\S]{0,160}\/Width 640[\s\S]{0,80}\/Height 640/.test(pdfSource));
    check("the reference-length invoice stays on one page", pdfSource.match(/\/Type\s*\/Page\b/g)?.length === 1);
    check("invoice has no making cost / profit", !/making|profit|karigar|labour/i.test(text));
    const qr = execFileSync("swift", [path.join(REPO, "scripts", "qr-decode.swift"), full]).toString().trim();
    check("Scan-to-pay QR decodes to the UPI link for the balance", qr.startsWith("upi://pay?") && qr.includes("pa=maniyar%40okaxis")
      && qr.includes("am=3500.00") && qr.includes(`tn=${setup.order.order_no}`), qr);
    execFileSync("sips", ["-s", "format", "png", full, "--out", path.join(SHOTS, "ours-invoice.png")], { stdio: "ignore" });
    if (process.env.SHOT_DIR) fs.copyFileSync(full, path.join(SHOTS, "sample-invoice.pdf"));
  }

  const backup = await run(`(async () => {
    await window.api.backup.setFolder(${JSON.stringify(backupDir)});
    const b = await window.api.backup.create();
    const list = await window.api.backup.list();
    const info = await window.api.backup.inspect(b.data.path);
    return { ok: b.success, list: list.data.length, info: info.data, path: b.data.path };
  })()`);
  check("backup from the installed app", backup.ok && backup.list === 1 && backup.info.customers === 1 && backup.info.orders === 1, JSON.stringify(backup.info));

  const longOrder = await run(`(async () => {
    const o = await window.api.orders.create({
      customer_id: ${JSON.stringify(setup.order.customer_id)}, order_date: Date.now(), delivery_date: Date.now() + 7 * 864e5,
      items: Array.from({ length: 24 }, (_, i) => ({
        template_id: ${JSON.stringify(setup.templateId)}, description: "Outfit " + String(i + 1).padStart(2, "0"),
        qty: 1, unit_price: 1000, charges: [{ label: "Lining", amount: 50 }]
      }))
    });
    const p = await window.api.payments.create({ order_id: o.data.id, amount: 500, method: "cash", paid_at: Date.now() });
    if (!p.success) throw new Error(p.error);
    return o.data;
  })()`);
  await go(`#/orders/${longOrder.id}`);
  await run(`[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Download Invoice")).click(); 0`);
  const longPdf = await waitForPdf(longOrder.order_no);
  check("long invoice PDF saved", !!longPdf);
  if (longPdf) {
    const text = execFileSync("swift", [path.join(REPO, "scripts", "pdf-text.swift"), longPdf]).toString();
    const pages = fs.readFileSync(longPdf).toString("latin1").match(/\/Type\s*\/Page\b/g)?.length ?? 0;
    check("long invoice paginates with every item, payment, balance and terms", pages > 1
      && Array.from({ length: 24 }, (_, i) => `Outfit ${String(i + 1).padStart(2, "0")}`).every((name) => text.includes(name))
      && text.includes("Amount Paid") && text.includes("24700.0") && text.includes("Please bring this invoice"), `pages=${pages}`);
  }

  await go("#/dashboard");
  await shot("ours-packaged-app.png");

  const staged = await run(`window.api.backup.restore(${JSON.stringify(backup.path)})`);
  check("restore staged from the installed app", staged.success && fs.existsSync(path.join(tmp, "darzi.db.restore")));
  ws.close();
  await stop(child);
  child = launch();
  await page();
  const orderNos = execFileSync("sqlite3", [path.join(tmp, "darzi.db"), "SELECT order_no FROM orders;"]).toString().trim();
  check("restart opens the restored database with the original order", orderNos === setup.order.order_no
    && !fs.existsSync(path.join(tmp, "darzi.db.restore")), orderNos);
} catch (e) {
  results.push(`ERROR | ${e.stack}`);
} finally {
  await stop(child);
  try {
    const out = execFileSync("sqlite3", [path.join(tmp, "darzi.db"), "SELECT MAX(version) FROM schema_version;"]).toString().trim();
    check("database in the temp folder, schema up to date", out === "6", `version=${out}`);
  } catch (e) {
    check("database in the temp folder", false, String(e));
  }
  console.log("\n" + results.join("\n"));
  const failed = results.filter((r) => !r.startsWith("PASS")).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(failed ? 1 : 0);
}
