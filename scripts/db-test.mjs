// Integration test for the real SQLite backend (orders, items, payments, settings).
// Run: npm run test:db  (builds electron first). Runs inside Electron (so better-sqlite3's
// native ABI matches) against a throwaway userData dir — never the user's real darzi.db.
import { app } from "electron";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist", "electron", "electron");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "darzi-test-"));
app.setPath("userData", tmp);

const results = [];
const check = (name, cond, detail = "") => results.push(`${cond ? "PASS" : "FAIL"} | ${name}${detail ? " | " + detail : ""}`);

app.whenReady().then(async () => {
  try {
    const { db } = await import(`${ROOT}/db/index.js`);
    const { seedBuiltinTemplates, seedAdditionalGarments } = await import(`${ROOT}/ipc/templates.js`);
    const customers = await import(`${ROOT}/db/queries/customers.js`);
    const measurements = await import(`${ROOT}/db/queries/measurements.js`);
    const o = await import(`${ROOT}/db/queries/orders.js`);
    const { orderCreateSchema, orderStatusSchema, orderItemUpdateSchema } = await import(`${ROOT}/../shared/schemas/order.js`);
    const { paymentCreateSchema } = await import(`${ROOT}/../shared/schemas/payment.js`);
    const { settingsSchema } = await import(`${ROOT}/../shared/schemas/settings.js`);

    seedBuiltinTemplates();
    const templates = db.prepare("SELECT * FROM garment_templates ORDER BY name").all();
    const shirt = templates.find((t) => t.name === "Men's Shirt");
    const pant = templates.find((t) => t.name === "Men's Pant / Trouser");
    check("templates seeded", templates.length === 19, `count=${templates.length}`);
    check("new template ids are UUIDs", /^[0-9a-f-]{36}$/.test(shirt.id), shirt.id);

    const cust = customers.createCustomer({ name: "Test Customer", phone: "9000000001" });
    const fields = db.prepare("SELECT * FROM measurement_fields WHERE template_id = ? ORDER BY sort_order").all(shirt.id);
    const meas = measurements.createMeasurement({
      customer_id: cust.id, template_id: shirt.id, name: "Regular shirt",
      values: fields.slice(0, 3).map((f, i) => ({ field_id: f.id, value: 30 + i })),
    });

    // Template ids seeded by older builds aren't UUIDs; the schema must still accept them.
    const legacyParse = orderCreateSchema.safeParse({
      customer_id: cust.id, order_date: Date.now(), delivery_date: Date.now(),
      items: [{ template_id: "1793117469362-abc12345", description: "x", qty: 1, unit_price: 1 }],
    });
    check("schema accepts legacy non-UUID ids", legacyParse.success);

    const orderDate = new Date("2026-10-27T10:00:00").getTime();
    const input = orderCreateSchema.parse({
      customer_id: cust.id,
      order_date: orderDate,
      delivery_date: orderDate + 7 * 86400000,
      notes: "Cotton",
      items: [
        { template_id: shirt.id, measurement_id: meas.id, description: "Shirt - cotton", qty: 2, unit_price: 550 },
        { template_id: pant.id, description: "Pant - formal", qty: 1, unit_price: 750 },
      ],
    });
    const order = o.createOrder(input);
    check("order created", !!order.id);
    check("order_no format", order.order_no === "ORD-2026-0001", order.order_no);
    check("total computed from items", order.total_amount === 1850, `total=${order.total_amount}`);
    check("new order status accepted", order.status === "accepted" && order.is_draft === false);

    const order2 = o.createOrder({ ...input, items: [input.items[1]] });
    check("order_no increments", order2.order_no === "ORD-2026-0002", order2.order_no);

    const list = o.listOrders({ page: 1, pageSize: 20 });
    check("list returns both", list.total === 2 && list.items.length === 2);
    check("list joins customer + item_count", list.items.find((x) => x.id === order.id)?.customer_name === "Test Customer"
      && list.items.find((x) => x.id === order.id)?.item_count === 2);
    check("search by order no", o.listOrders({ search: "0002", page: 1, pageSize: 20 }).total === 1);
    check("search by customer name", o.listOrders({ search: "test cust", page: 1, pageSize: 20 }).total === 2);
    check("search by phone", o.listOrders({ search: "9000000001", page: 1, pageSize: 20 }).total === 2);
    check("filter by customer", o.listOrders({ customerId: cust.id, page: 1, pageSize: 20 }).total === 2);
    check("pagination", o.listOrders({ page: 2, pageSize: 1 }).items.length === 1);

    const details = o.getOrderWithDetails(order.id);
    check("details: customer hydrated", details.customer.name === "Test Customer");
    check("details: items with template", details.items.length === 2 && details.items[0].template.name === "Men's Shirt");
    check("details: measurement values hydrated", details.items[0].measurement?.values.length === 3);
    check("details: unlinked item has no measurement", details.items[1].measurement === undefined);

    const upd = o.updateOrder(order.id, { notes: "Linen", delivery_date: orderDate + 10 * 86400000 });
    check("update order", upd.notes === "Linen" && upd.delivery_date === orderDate + 10 * 86400000);
    check("update status", o.updateOrderStatus(order.id, orderStatusSchema.parse("stitching")).status === "stitching");
    check("filter by status", o.listOrders({ status: "stitching", page: 1, pageSize: 20 }).total === 1);
    check("invalid status rejected", !orderStatusSchema.safeParse("bogus").success);

    const shirtItem = details.items[0];
    const editedItem = o.updateOrderItem(shirtItem.id, { qty: 3 });
    check("item update recomputes amount", editedItem.amount === 1650, `amount=${editedItem.amount}`);
    check("item update recomputes order total", o.getOrder(order.id).total_amount === 2400);
    const added = o.createOrderItem({ order_id: order.id, template_id: shirt.id, description: "Extra", qty: 1, unit_price: 100 });
    check("add item", !!added && o.getOrder(order.id).total_amount === 2500);
    check("item status", o.updateOrderItemStatus(added.id, "cutting").status === "cutting");
    check("delete item recomputes total", o.deleteOrderItem(added.id) && o.getOrder(order.id).total_amount === 2400);
    check("add item to missing order fails", o.createOrderItem({ order_id: "nope", template_id: shirt.id, description: "x", qty: 1, unit_price: 1 }) === undefined);

    const p1 = o.createPayment(paymentCreateSchema.parse({ order_id: order.id, amount: 1000, method: "cash", paid_at: Date.now(), note: "Advance" }));
    const p2 = o.createPayment(paymentCreateSchema.parse({ order_id: order.id, amount: 400, method: "upi", upi_ref: "UPI1", paid_at: Date.now() }));
    check("payments recompute amount_paid", o.getOrder(order.id).amount_paid === 1400);
    check("payments listed", o.listPaymentsByOrder(order.id).length === 2 && o.getOrderWithDetails(order.id).payments.length === 2);
    check("delete payment recomputes", o.deletePayment(p2.id) && o.getOrder(order.id).amount_paid === 1000);
    check("zero payment rejected", !paymentCreateSchema.safeParse({ order_id: order.id, amount: 0, method: "cash", paid_at: 1 }).success);

    let fkError = "";
    try { o.createOrder({ ...input, customer_id: "missing-customer" }); } catch (e) { fkError = String(e.message); }
    check("missing customer blocked by FK", fkError.includes("FOREIGN KEY"), fkError);
    check("failed create left no partial order", o.listOrders({ page: 1, pageSize: 20 }).total === 2);

    check("soft delete order", o.deleteOrder(order2.id) && o.getOrder(order2.id) === undefined);
    check("deleted order hidden from list", o.listOrders({ page: 1, pageSize: 20 }).total === 1);
    const order3 = o.createOrder({ ...input, items: [input.items[1]] });
    check("order_no not reused after delete", order3.order_no === "ORD-2026-0003", order3.order_no);

    // ---------------- Making cost (internal) ----------------
    const costs = await import(`${ROOT}/db/queries/costs.js`);
    const { costLinesSchema } = await import(`${ROOT}/../shared/schemas/cost.js`);
    costs.seedCostDefaults();
    const shirtDefaults = costs.getCostDefaultLines(shirt.id);
    const shirtPerPiece = shirtDefaults.reduce((s, l) => s + l.amount, 0);
    check("cost defaults seeded for shirt", shirtDefaults.length === 4 && shirtPerPiece === 220, `perPiece=${shirtPerPiece}`);
    check("cost defaults seeded for 11 garments", new Set(costs.listCostDefaults().map((d) => d.template_id)).size === 11);
    check("garments without starter costs have none", costs.getCostDefaultLines(templates.find((t) => t.name === "Apron").id).length === 0);

    const cOrder = o.createOrder(orderCreateSchema.parse({
      customer_id: cust.id, order_date: orderDate, delivery_date: orderDate,
      items: [
        { template_id: shirt.id, description: "Shirt (defaults)", qty: 2, unit_price: 550 },
        { template_id: pant.id, description: "Pant (custom cost)", qty: 1, unit_price: 750,
          costs: [{ category: "labour", label: "Karigar", amount: 200 }, { category: "material", label: "Zip", amount: 15 }] },
        { template_id: shirt.id, description: "Shirt (no cost)", qty: 1, unit_price: 500, costs: [] },
      ],
    }));
    let cd = o.getOrderWithDetails(cOrder.id);
    const [cShirt, cPant, cFree] = cd.items;
    check("item copies garment defaults when costs omitted", cShirt.costs.length === 4 && cShirt.costs[0].label === "Stitching (karigar)");
    check("item making_cost = qty × per-piece", cShirt.making_cost === 440, `cost=${cShirt.making_cost}`);
    check("explicit cost lines used as given", cPant.costs.length === 2 && cPant.making_cost === 215, `cost=${cPant.making_cost}`);
    check("empty costs [] means no cost", cFree.costs.length === 0 && cFree.making_cost === 0);
    check("order making_cost = Σ items", cd.making_cost === 655, `cost=${cd.making_cost}`);
    check("order total unaffected by cost", cd.total_amount === 2350, `total=${cd.total_amount}`);
    check("list row carries making_cost", o.listOrders({ search: cOrder.order_no, page: 1, pageSize: 5 }).items[0].making_cost === 655);

    o.updateOrderItem(cShirt.id, { qty: 3 });
    cd = o.getOrderWithDetails(cOrder.id);
    check("qty change rescales making cost", cd.items[0].making_cost === 660 && cd.making_cost === 875, `item=${cd.items[0].making_cost} order=${cd.making_cost}`);
    o.updateOrderItem(cPant.id, { costs: [{ category: "fabric", label: "Cloth (shop supplied)", amount: 400 }] });
    cd = o.getOrderWithDetails(cOrder.id);
    check("cost lines replaced on edit", cd.items[1].costs.length === 1 && cd.items[1].costs[0].category === "fabric" && cd.items[1].making_cost === 400);
    check("order making_cost follows edit", cd.making_cost === 1060, `cost=${cd.making_cost}`);
    const extra = o.createOrderItem({ order_id: cOrder.id, template_id: pant.id, description: "Added pant", qty: 2, unit_price: 700 });
    check("added item copies defaults", extra.making_cost === 520, `cost=${extra.making_cost}`);
    o.deleteOrderItem(extra.id);
    check("deleting item removes its costs", db.prepare("SELECT COUNT(*) AS n FROM order_item_costs WHERE order_item_id = ?").get(extra.id).n === 0
      && o.getOrder(cOrder.id).making_cost === 1060);

    costs.setCostDefaults(shirt.id, [{ category: "labour", label: "Karigar", amount: 120 }]);
    check("editing defaults updates future items", o.createOrderItem({ order_id: cOrder.id, template_id: shirt.id, description: "New shirt", qty: 1, unit_price: 500 }).making_cost === 120);
    check("editing defaults leaves existing items alone", o.getOrderWithDetails(cOrder.id).items[0].making_cost === 660);
    check("set defaults for missing garment fails", costs.setCostDefaults("nope", []) === undefined);
    check("negative cost rejected", !costLinesSchema.safeParse([{ category: "labour", label: "x", amount: -5 }]).success);
    check("unknown category rejected", !costLinesSchema.safeParse([{ category: "rent", label: "x", amount: 5 }]).success);
    check("blank cost name rejected", !costLinesSchema.safeParse([{ category: "labour", label: "  ", amount: 5 }]).success);
    costs.setCostDefaults(shirt.id, []);
    costs.seedCostDefaults();
    check("seeding runs once (cleared defaults stay cleared)", costs.getCostDefaultLines(shirt.id).length === 0);

    // ---------------- Payments (Phase 4) ----------------
    const pOrder = o.createOrder(orderCreateSchema.parse({
      customer_id: cust.id, order_date: orderDate, delivery_date: orderDate,
      items: [{ template_id: pant.id, description: "Pant", qty: 2, unit_price: 800 }],
      advance: { amount: 500, method: "upi", upi_ref: "UPI-ADV-1" },
    }));
    const pDetails = o.getOrderWithDetails(pOrder.id);
    check("advance recorded with the order", pOrder.amount_paid === 500 && pDetails.payments.length === 1
      && pDetails.payments[0].note === "Advance" && pDetails.payments[0].method === "upi");
    check("order without advance has no payment", o.getOrderWithDetails(cOrder.id).payments.length === 0);
    check("zero advance rejected", !orderCreateSchema.safeParse({ ...input, advance: { amount: 0, method: "cash" } }).success);
    for (const method of ["card", "bank"]) {
      const pm = o.createPayment(paymentCreateSchema.parse({ order_id: pOrder.id, amount: 100, method, upi_ref: `${method}-ref`, paid_at: Date.now() }));
      check(`${method} payment accepted by DB`, pm?.method === method);
    }
    check("amount_paid sums all methods", o.getOrder(pOrder.id).amount_paid === 700);
    check("unknown method rejected", !paymentCreateSchema.safeParse({ order_id: pOrder.id, amount: 1, method: "cheque", paid_at: 1 }).success);
    const byCustomer = o.listPaymentsByCustomer(cust.id);
    check("payments listed per customer with order no", byCustomer.length >= 4 && byCustomer.every((p) => typeof p.order_no === "string")
      && byCustomer.some((p) => p.order_no === pOrder.order_no));
    const otherCust = customers.createCustomer({ name: "Other", phone: "9000000002" });
    check("other customer sees no payments", o.listPaymentsByCustomer(otherCust.id).length === 0);
    o.deleteOrder(pOrder.id);
    check("deleted order's payments hidden from customer list", !o.listPaymentsByCustomer(cust.id).some((p) => p.order_no === pOrder.order_no));

    // Migration 003 rebuilds the payments table — make sure existing rows survive it.
    const Database = (await import("better-sqlite3")).default;
    const migDir = path.join(ROOT, "..", "..", "..", "electron", "db", "migrations");
    const mem = new Database(":memory:");
    mem.pragma("foreign_keys = ON");
    mem.exec(fs.readFileSync(path.join(migDir, "001_initial_schema.sql"), "utf-8"));
    mem.exec(`INSERT INTO customers VALUES ('c','n','1',NULL,NULL,NULL,1,1,NULL);
      INSERT INTO orders (id, customer_id, order_no, order_date, delivery_date, created_at, updated_at) VALUES ('o','c','ORD-1',1,1,1,1);
      INSERT INTO payments VALUES ('p','o',250,'upi','REF',5,'old',5);`);
    mem.exec(fs.readFileSync(path.join(migDir, "002_making_costs.sql"), "utf-8"));
    mem.exec(fs.readFileSync(path.join(migDir, "003_payment_methods.sql"), "utf-8"));
    const kept = mem.prepare("SELECT * FROM payments").all();
    check("migration 003 keeps existing payments", kept.length === 1 && kept[0].amount === 250 && kept[0].upi_ref === "REF" && kept[0].note === "old");
    let cardOk = true;
    try { mem.prepare("INSERT INTO payments VALUES ('p2','o',10,'card',NULL,6,NULL,6)").run(); } catch { cardOk = false; }
    check("migration 003 allows card", cardOk);
    let fkKept = false;
    try { mem.prepare("INSERT INTO payments VALUES ('p3','missing',10,'cash',NULL,6,NULL,6)").run(); } catch { fkKept = true; }
    check("migration 003 keeps order foreign key", fkKept);

    // Migration 004 rebuilds orders + order_items (new statuses). Nothing hanging off them may be lost.
    mem.exec(`INSERT INTO garment_templates VALUES ('t','Shirt','men',1,1,1);
      INSERT INTO order_items (id, order_id, template_id, description, qty, unit_price, amount, status, created_at, making_cost)
        VALUES ('i1','o','t','Shirt',2,500,1000,'pending',1,440), ('i2','o','t','Shirt 2',1,500,500,'stitching',2,0);
      INSERT INTO order_item_costs VALUES ('k1','i1','labour','Karigar',220,0,1);
      UPDATE orders SET status = 'pending', making_cost = 440 WHERE id = 'o';`);
    mem.exec(fs.readFileSync(path.join(migDir, "004_order_details.sql"), "utf-8"));
    const mOrder = mem.prepare("SELECT * FROM orders WHERE id = 'o'").get();
    const mItems = mem.prepare("SELECT * FROM order_items ORDER BY id").all();
    check("migration 004 maps pending -> accepted", mOrder.status === "accepted" && mItems[0].status === "accepted" && mItems[1].status === "stitching");
    check("migration 004 keeps order money", mOrder.making_cost === 440 && mOrder.amount_paid === 0 && mOrder.is_draft === 0);
    check("migration 004 keeps items + defaults new columns", mItems.length === 2 && mItems[0].making_cost === 440 && mItems[0].amount === 1000
      && mItems[0].work_type === "stitching" && mItems[0].stitch_options === "{}" && mItems[0].delivery_date === null && mItems[0].is_priority === 0);
    check("migration 004 keeps cost lines", mem.prepare("SELECT COUNT(*) AS n FROM order_item_costs").get().n === 1);
    check("migration 004 keeps payments", mem.prepare("SELECT COUNT(*) AS n FROM payments").get().n === 2);
    check("migration 004 re-enables foreign keys", mem.pragma("foreign_keys", { simple: true }) === 1);
    check("migration 004 leaves no FK violations", mem.pragma("foreign_key_check").length === 0);
    let finishingOk = true;
    try { mem.prepare("UPDATE order_items SET status = 'finishing' WHERE id = 'i2'").run(); } catch { finishingOk = false; }
    check("migration 004 allows finishing", finishingOk);
    let pendingBlocked = false;
    try { mem.prepare("UPDATE orders SET status = 'pending' WHERE id = 'o'").run(); } catch { pendingBlocked = true; }
    check("migration 004 rejects old pending status", pendingBlocked);

    mem.prepare("DELETE FROM orders WHERE id = 'o'").run();
    check("migration 003 keeps cascade delete", mem.prepare("SELECT COUNT(*) AS n FROM payments").get().n === 0);
    check("migration 004 keeps cascade order -> items -> costs", mem.prepare("SELECT COUNT(*) AS n FROM order_items").get().n === 0
      && mem.prepare("SELECT COUNT(*) AS n FROM order_item_costs").get().n === 0);
    mem.exec(fs.readFileSync(path.join(migDir, "005_delivered_at.sql"), "utf-8"));
    mem.exec(fs.readFileSync(path.join(migDir, "006_customer_fields.sql"), "utf-8"));
    const mCust = mem.prepare("SELECT * FROM customers WHERE id = 'c'").get();
    check("migration 006 keeps customers, new fields empty", mCust.name === "n" && mCust.dob === null && mCust.gender === null
      && mCust.city === null && mCust.state === null && mCust.postal_code === null);
    check("migration 006 adds measurement photo", mem.prepare("PRAGMA table_info(measurements)").all().some((c) => c.name === "photo"));
    let badGender = false;
    try { mem.prepare("UPDATE customers SET gender = 'x' WHERE id = 'c'").run(); } catch { badGender = true; }
    check("migration 006 rejects unknown gender", badGender);
    mem.close();

    // ---------------- Phase 5: Darzee order details ----------------
    db.prepare("INSERT INTO garment_templates (id, name, category, is_builtin, created_at, updated_at) VALUES ('custom-tshirt', 'T-Shirt', 'unisex', 0, 1, 1)").run();
    seedAdditionalGarments();
    seedAdditionalGarments();
    const allTemplates = db.prepare("SELECT * FROM garment_templates").all();
    check("missing garments added once", allTemplates.length === 24, `count=${allTemplates.length}`);
    for (const name of ["Indo Western", "Co-ord Set", "Bandi", "Pajama"]) {
      const t = allTemplates.find((x) => x.name === name);
      const nFields = t ? db.prepare("SELECT COUNT(*) AS n FROM measurement_fields WHERE template_id = ?").get(t.id).n : 0;
      check(`${name} seeded with fields + costs`, !!t && t.is_builtin === 1 && nFields > 0 && costs.getCostDefaultLines(t.id).length > 0);
    }
    check("shop's own same-name garment left alone", allTemplates.filter((t) => t.name === "T-Shirt").length === 1
      && costs.getCostDefaultLines("custom-tshirt").length === 0);

    const trial = orderDate + 3 * 86400000;
    const dOrder = o.createOrder(orderCreateSchema.parse({
      customer_id: cust.id, order_date: orderDate, delivery_date: orderDate + 7 * 86400000,
      items: [
        { template_id: shirt.id, description: "Detailed shirt", qty: 2, unit_price: 600, costs: [{ category: "labour", label: "K", amount: 150 }],
          work_type: "stitching", trial_date: trial, is_priority: true, special_instructions: "  Slim fit, no pocket  ",
          stitch_options: { "shirt.collar": "Mandarin", "shirt.sleeve": "Half" },
          charges: [{ label: "Lining", amount: 100 }, { label: "Urgent", amount: 50 }] },
        { template_id: pant.id, description: "Alter pant", qty: 1, unit_price: 150, costs: [], work_type: "alteration",
          delivery_date: orderDate + 2 * 86400000 },
      ],
    }));
    let dd = o.getOrderWithDetails(dOrder.id);
    const [dShirt, dPant] = dd.items;
    check("item amount = qty × price + charges", dShirt.amount === 1350, `amount=${dShirt.amount}`);
    check("charges stored in order", dShirt.charges.length === 2 && dShirt.charges[0].label === "Lining" && dShirt.charges[1].sort_order === 1);
    check("charges don't touch making cost", dShirt.making_cost === 300, `cost=${dShirt.making_cost}`);
    check("order total includes charges", dd.total_amount === 1500, `total=${dd.total_amount}`);
    check("item details round-trip", dShirt.trial_date === trial && dShirt.is_priority === true && dShirt.work_type === "stitching"
      && dShirt.special_instructions === "Slim fit, no pocket" && dShirt.stitch_options["shirt.collar"] === "Mandarin");
    check("defaults: no trial, follows order date, not priority", dPant.trial_date === null && dShirt.delivery_date === null
      && dPant.is_priority === false && dPant.work_type === "alteration" && dPant.delivery_date === orderDate + 2 * 86400000);
    check("list row is_draft is boolean", o.listOrders({ search: dOrder.order_no, page: 1, pageSize: 5 }).items[0].is_draft === false);

    o.updateOrderItem(dShirt.id, orderItemUpdateSchema.parse({ charges: [{ label: "Lining", amount: 200 }], qty: 1,
      stitch_options: { "shirt.collar": "Spread" }, special_instructions: null, is_priority: false, trial_date: null }));
    dd = o.getOrderWithDetails(dOrder.id);
    check("charges replaced on edit + amount recomputed", dd.items[0].charges.length === 1 && dd.items[0].amount === 800, `amount=${dd.items[0].amount}`);
    check("item edits saved", dd.items[0].stitch_options["shirt.collar"] === "Spread" && !dd.items[0].stitch_options["shirt.sleeve"]
      && dd.items[0].special_instructions === null && dd.items[0].is_priority === false && dd.items[0].trial_date === null);
    check("order total follows charge edit", dd.total_amount === 950, `total=${dd.total_amount}`);
    o.updateOrderItem(dShirt.id, { unit_price: 700 });
    check("price edit keeps charges in amount", o.getOrderItem(dShirt.id).amount === 900);
    check("bad stitch options rejected", !orderItemUpdateSchema.safeParse({ stitch_options: { "shirt.collar": "" } }).success);
    check("bad work type rejected", !orderItemUpdateSchema.safeParse({ work_type: "repair" }).success);
    check("long instructions rejected", !orderItemUpdateSchema.safeParse({ special_instructions: "x".repeat(801) }).success);

    // Order status follows the slowest item.
    o.updateOrderItemStatus(dShirt.id, "finishing");
    check("order stays at slowest item", o.getOrder(dOrder.id).status === "accepted");
    o.updateOrderItemStatus(dPant.id, "ready");
    check("order moves with slowest item", o.getOrder(dOrder.id).status === "finishing");
    o.updateOrderItemStatus(dShirt.id, "ready");
    check("all items ready => order ready", o.getOrder(dOrder.id).status === "ready");
    o.updateOrderStatus(dOrder.id, "delivered");
    check("delivering order delivers every item", o.getOrderWithDetails(dOrder.id).items.every((i) => i.status === "delivered"));
    o.updateOrderStatus(dOrder.id, "cancelled");
    o.updateOrderItemStatus(dShirt.id, "stitching");
    check("cancelled order not moved by items", o.getOrder(dOrder.id).status === "cancelled");

    // Drafts
    const maxSeq = () => db.prepare("SELECT MAX(CAST(substr(order_no, 10) AS INTEGER)) AS n FROM orders WHERE order_no LIKE 'ORD-2026-%'").get().n;
    const before = maxSeq();
    const draft = o.createOrder(orderCreateSchema.parse({ ...input, is_draft: true }));
    check("draft gets placeholder number", draft.is_draft === true && /^DRAFT-[0-9A-F]{8}$/.test(draft.order_no), draft.order_no);
    const afterDraft = o.createOrder(orderCreateSchema.parse({ ...input, items: [input.items[1]] }));
    check("draft doesn't use up an order number", afterDraft.order_no === `ORD-2026-${String(before + 1).padStart(4, "0")}`, afterDraft.order_no);
    const confirmed = o.confirmOrder(draft.id);
    check("confirm assigns next number", confirmed.is_draft === false && confirmed.order_no.startsWith("ORD-2026-")
      && Number(confirmed.order_no.slice(-4)) === Number(afterDraft.order_no.slice(-4)) + 1, confirmed.order_no);
    check("confirm is idempotent", o.confirmOrder(draft.id).order_no === confirmed.order_no);
    check("confirm missing order", o.confirmOrder("nope") === undefined);

    // ---------------- Phase 6: order tabs ----------------
    const tc = customers.createCustomer({ name: "Tab Tester", phone: "9000000077" });
    const NOW = new Date("2026-10-28T15:00:00").getTime();
    const DAY = 86400000;
    const mk = (extra, deliveryOffset, itemsExtra = {}) => o.createOrder(orderCreateSchema.parse({
      customer_id: tc.id, order_date: NOW - 5 * DAY, delivery_date: NOW + deliveryOffset * DAY,
      items: [{ template_id: shirt.id, description: "Tab shirt", qty: 1, unit_price: 1000, costs: [], ...itemsExtra }], ...extra,
    }));
    const tPast = mk({}, -2);                                   // active, past due
    const tToday = mk({}, 0, { trial_date: NOW + 2 * DAY });    // active, upcoming (due today counts as upcoming)
    const tLater = mk({}, 5);                                   // active, upcoming
    const tReadyDue = mk({ advance: { amount: 400, method: "cash" } }, 1);
    o.updateOrderItemStatus(o.getOrderWithDetails(tReadyDue.id).items[0].id, "ready"); // pending payment (+ upcoming)
    const tDeliveredPaid = mk({ advance: { amount: 1000, method: "cash" } }, -10);
    o.updateOrderStatus(tDeliveredPaid.id, "delivered");       // delivered, settled
    const tDeliveredDue = mk({}, -3);
    o.updateOrderStatus(tDeliveredDue.id, "delivered");        // delivered + pending payment
    const tDraft = mk({ is_draft: true }, 3);                   // draft only
    const tCancelled = mk({}, -1);
    o.updateOrderStatus(tCancelled.id, "cancelled");           // cancelled only

    const ids = (tab, extra = {}) => o.listOrders({ customerId: tc.id, tab, page: 1, pageSize: 50, ...extra }, NOW).items.map((x) => x.id).sort();
    const same = (a, b) => JSON.stringify(a) === JSON.stringify([...b].sort());
    check("tab active", same(ids("active"), [tPast.id, tToday.id, tLater.id, tReadyDue.id]), ids("active").length);
    check("tab past due", same(ids("past_due"), [tPast.id]));
    check("tab upcoming (today counts)", same(ids("upcoming"), [tToday.id, tLater.id, tReadyDue.id]));
    check("tab pending payment", same(ids("pending_payment"), [tReadyDue.id, tDeliveredDue.id]));
    check("tab delivered", same(ids("delivered"), [tDeliveredPaid.id, tDeliveredDue.id]));
    check("tab draft", same(ids("draft"), [tDraft.id]));
    check("tab cancelled", same(ids("cancelled"), [tCancelled.id]));
    const counts = o.orderTabCounts({ customerId: tc.id }, NOW);
    check("tab counts match lists", counts.active === 4 && counts.past_due === 1 && counts.upcoming === 3 && counts.pending_payment === 2
      && counts.delivered === 2 && counts.draft === 1 && counts.cancelled === 1, JSON.stringify(counts));
    check("tab counts follow search", o.orderTabCounts({ search: "nobody-matches-this" }, NOW).active === 0);
    check("outfit status filter", same(ids("active", { itemStatus: "ready" }), [tReadyDue.id]));
    check("delivery date window", same(ids("delivered", { deliveryFrom: NOW - 4 * DAY, deliveryTo: NOW }), [tDeliveredDue.id]));
    const row = o.listOrders({ customerId: tc.id, tab: "upcoming", search: tToday.order_no, page: 1, pageSize: 5 }, NOW).items[0];
    check("list row: phone, earliest trial, item sub-rows", row.customer_phone === "9000000077" && row.trial_date === NOW + 2 * DAY
      && row.items.length === 1 && row.items[0].template_name === "Men's Shirt" && row.items[0].delivery_date === tToday.delivery_date
      && row.items[0].is_priority === false && row.items[0].status === "accepted");
    check("unknown tab ignored", o.listOrders({ customerId: tc.id, tab: "bogus", page: 1, pageSize: 50 }, NOW).total === 8);

    // ---------------- Phase 7: dashboard (hand-calculated, September 2026) ----------------
    const { dashboardSummary } = await import(`${ROOT}/db/queries/dashboard.js`);
    const sep = (day, h = 11) => new Date(2026, 8, day, h).getTime();
    const pajamaT = db.prepare("SELECT id FROM garment_templates WHERE name = 'Pajama'").get();
    const cA = customers.createCustomer({ name: "Dash A", phone: "9000000101" });
    const cB = customers.createCustomer({ name: "Dash B", phone: "9000000102" });
    db.prepare("UPDATE customers SET created_at = ? WHERE id = ?").run(sep(5), cA.id);
    db.prepare("UPDATE customers SET created_at = ? WHERE id = ?").run(new Date(2026, 7, 20).getTime(), cB.id);
    const L = (amount, category = "labour") => ({ category, label: category, amount });
    const dO1 = o.createOrder(orderCreateSchema.parse({ customer_id: cA.id, order_date: sep(3), delivery_date: sep(12), items: [
      { template_id: shirt.id, description: "S", qty: 2, unit_price: 600, costs: [L(150), L(50, "material")] },
      { template_id: pant.id, description: "P", qty: 1, unit_price: 800, costs: [L(250)], charges: [{ label: "Lining", amount: 100 }] },
    ] }));
    const dO2 = o.createOrder(orderCreateSchema.parse({ customer_id: cB.id, order_date: sep(16), delivery_date: sep(20), items: [
      { template_id: pajamaT.id, description: "Alt", qty: 1, unit_price: 200, costs: [], work_type: "alteration" },
      { template_id: shirt.id, description: "S2", qty: 1, unit_price: 500, costs: [L(150)] },
    ] }));
    const dO3 = o.createOrder(orderCreateSchema.parse({ customer_id: cB.id, order_date: sep(30), delivery_date: sep(30), items: [
      { template_id: shirt.id, description: "Cancelled", qty: 5, unit_price: 999, costs: [L(1)] } ] }));
    o.updateOrderStatus(dO3.id, "cancelled");
    o.createOrder(orderCreateSchema.parse({ customer_id: cA.id, order_date: sep(10), delivery_date: sep(15), is_draft: true, items: [
      { template_id: shirt.id, description: "Draft", qty: 1, unit_price: 777, costs: [] } ] }));
    const dO5 = o.createOrder(orderCreateSchema.parse({ customer_id: cA.id, order_date: new Date(2026, 7, 25).getTime(), delivery_date: sep(8), items: [
      { template_id: shirt.id, description: "August", qty: 1, unit_price: 400, costs: [] } ] }));
    o.updateOrderStatus(dO5.id, "delivered");
    check("delivered_at stamped on delivery", typeof o.getOrder(dO5.id).delivered_at === "number");
    db.prepare("UPDATE orders SET delivered_at = ? WHERE id = ?").run(sep(8), dO5.id);
    o.updateOrderStatus(dO5.id, "delivered");
    check("delivered_at keeps first delivery time", o.getOrder(dO5.id).delivered_at === sep(8));
    o.createPayment({ order_id: dO1.id, amount: 1000, method: "cash", paid_at: sep(3) });
    o.createPayment({ order_id: dO1.id, amount: 500, method: "upi", paid_at: sep(20) });
    o.createPayment({ order_id: dO5.id, amount: 300, method: "bank", paid_at: sep(9) });
    o.createPayment({ order_id: dO2.id, amount: 700, method: "cash", paid_at: new Date(2026, 9, 2).getTime() }); // October

    const dash = dashboardSummary("2026-09");
    const k = dash.kpis;
    check("dash: total sales ₹2,800 (drafts + cancelled out)", k.total_sales === 2800, k.total_sales);
    check("dash: making cost ₹800", k.making_cost === 800, k.making_cost);
    check("dash: profit ₹2,000 at 71.4%", k.profit === 2000 && k.margin === 71.4, `${k.profit} ${k.margin}`);
    check("dash: amount received ₹1,800 (by payment date)", k.amount_received === 1800, k.amount_received);
    check("dash: orders received 2 / closed 1", k.orders_received === 2 && k.orders_closed === 1, `${k.orders_received}/${k.orders_closed}`);
    check("dash: new 1 / total 2 customers", k.new_customers === 1 && k.total_customers === 2, `${k.new_customers}/${k.total_customers}`);
    check("dash: weekly sales + cost", JSON.stringify(dash.weekly.map((w) => [w.sales, w.making_cost]))
      === JSON.stringify([[2100, 650], [0, 0], [700, 150], [0, 0], [0, 0]]), JSON.stringify(dash.weekly));
    check("dash: stitching vs alteration", dash.work_split.find((w) => w.work_type === "stitching").amount === 2600
      && dash.work_split.find((w) => w.work_type === "alteration").amount === 200);
    check("dash: payment split", JSON.stringify(dash.payment_split) === JSON.stringify([
      { method: "cash", amount: 1000 }, { method: "upi", amount: 500 }, { method: "bank", amount: 300 }]), JSON.stringify(dash.payment_split));
    const shirtRow = dash.outfits.find((r) => r.outfit === "Men's Shirt");
    check("dash: outfit revenue vs cost (shirt)", shirtRow.pieces === 3 && shirtRow.revenue === 1700 && shirtRow.making_cost === 550
      && shirtRow.profit === 1150 && shirtRow.avg_cost === 183.33 && shirtRow.avg_price === 566.67, JSON.stringify(shirtRow));
    check("dash: outfit rows sorted by revenue", dash.outfits.map((r) => r.outfit).join(",") === "Men's Shirt,Men's Pant / Trouser,Pajama");
    check("dash: pajama alteration has no cost, no margin issue", dash.outfits[2].making_cost === 0 && dash.outfits[2].margin === 100);
    check("dash: cost by category", JSON.stringify(dash.cost_by_category) === JSON.stringify([
      { category: "labour", amount: 700 }, { category: "material", amount: 100 }]), JSON.stringify(dash.cost_by_category));
    check("dash: top customers", dash.top_customers.length === 2 && dash.top_customers[0].name === "Dash A" && dash.top_customers[0].sales === 2100
      && dash.top_customers[0].profit === 1450 && dash.top_customers[1].orders === 1);
    const empty = dashboardSummary("2025-01");
    check("dash: empty month", empty.kpis.total_sales === 0 && empty.kpis.margin === null && empty.outfits.length === 0 && empty.weekly.length === 5);

    // ---------------- Phase 8: customer fields, profile stats, slip photos ----------------
    // Lifetime numbers, worked by hand from the dashboard orders above:
    // A: Sep order 2100 (cost 650, paid 1500) + Aug order 400 (cost 0, paid 300); the draft doesn't count.
    // B: 700 (cost 150, paid 700); the cancelled order doesn't count.
    const sA = customers.customerStats(cA.id);
    check("p8 stats A: 2 orders, revenue 2500, cost 650", sA.orders === 2 && sA.revenue === 2500 && sA.making_cost === 650, JSON.stringify(sA));
    check("p8 stats A: profit 1850 at 74%, pending 700", sA.profit === 1850 && sA.margin === 74 && sA.pending === 700);
    check("p8 stats A: last order is the September one", sA.last_order_date === sep(3));
    const sB = customers.customerStats(cB.id);
    check("p8 stats B: cancelled excluded, nothing pending", sB.orders === 1 && sB.revenue === 700 && sB.making_cost === 150
      && sB.profit === 550 && sB.margin === 78.6 && sB.pending === 0, JSON.stringify(sB));
    const noOrders = customers.createCustomer({ name: "Fresh", phone: "9000000201" });
    const s0 = customers.customerStats(noOrders.id);
    check("p8 stats: no orders", s0.orders === 0 && s0.revenue === 0 && s0.margin === null && s0.last_order_date === null);
    check("p8 stats: unknown customer", customers.customerStats("missing") === undefined);
    const rowA = customers.listCustomers({ search: "Dash A", page: 1, pageSize: 5 }).items[0];
    check("p8 list row: orders, last order, pending", rowA.order_count === 2 && rowA.last_order_date === sep(3) && rowA.pending === 700,
      JSON.stringify({ n: rowA.order_count, p: rowA.pending }));
    // Overpaid order doesn't offset what's owed elsewhere.
    o.createPayment({ order_id: dO2.id, amount: 50, method: "cash", paid_at: sep(21) });
    check("p8 pending never negative", customers.customerStats(cB.id).pending === 0);

    const { customerCreateSchema, customerUpdateSchema } = await import(`${ROOT}/../shared/schemas/customer.js`);
    const dob = new Date(1988, 6, 9, 12).getTime();
    const full = customers.createCustomer(customerCreateSchema.parse({ name: " Imran Shaikh ", phone: "9000000202", email: "",
      dob, gender: "male", address: "Plot 7", city: "Hubballi", state: "Karnataka", postal_code: "580020", notes: "" }));
    check("p8 create: all fields saved, blanks stored as NULL", full.name === "Imran Shaikh" && full.dob === dob && full.gender === "male"
      && full.city === "Hubballi" && full.postal_code === "580020" && full.email === null && full.notes === null);
    const cleared = customers.updateCustomer(full.id, customerUpdateSchema.parse({ city: "", gender: null, dob: null, state: "KA" }));
    check("p8 update: blank clears, others kept", cleared.city === null && cleared.gender === null && cleared.dob === null
      && cleared.state === "KA" && cleared.address === "Plot 7" && cleared.name === "Imran Shaikh");
    check("p8 update: empty name ignored", customers.updateCustomer(full.id, { name: "" }).name === "Imran Shaikh");
    const rejects = (input) => !customerUpdateSchema.safeParse(input).success;
    check("p8 schema: future birthday, bad gender, bad postal code rejected",
      rejects({ dob: Date.now() + 3 * 86400000 }) && rejects({ gender: "x" }) && rejects({ postal_code: "58#0" }) && rejects({ dob: new Date(1850, 0, 1).getTime() }));

    const { measurementCreateSchema, measurementUpdateSchema } = await import(`${ROOT}/../shared/schemas/measurement.js`);
    const photo = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==";
    const slip = measurements.createMeasurement(measurementCreateSchema.parse({ customer_id: full.id, template_id: shirt.id, name: "Slip only", values: [], photo }));
    const slipListed = measurements.listMeasurementsByCustomer(full.id).find((m) => m.id === slip.id);
    check("p8 photo: list says has_photo without sending it", slipListed.has_photo === true && !("photo" in slipListed));
    check("p8 photo: detail returns it", measurements.getMeasurementWithDetails(slip.id).photo === photo);
    measurements.updateMeasurement(slip.id, measurementUpdateSchema.parse({ name: "Renamed" }));
    check("p8 photo: kept when not sent", measurements.getMeasurementWithDetails(slip.id).photo === photo);
    measurements.updateMeasurement(slip.id, measurementUpdateSchema.parse({ photo: null }));
    const noPhoto = measurements.getMeasurementWithDetails(slip.id);
    check("p8 photo: removed with null", noPhoto.photo === null && noPhoto.has_photo === false && noPhoto.name === "Renamed");
    check("p8 photo: non-image rejected", !measurementUpdateSchema.safeParse({ photo: "data:text/html;base64,PGI+" }).success
      && !measurementUpdateSchema.safeParse({ photo: "javascript:alert(1)" }).success);

    const { measurementSections } = await import(`${ROOT}/../shared/measurementSections.js`);
    const secOf = (name) => measurementSections(db.prepare(
      "SELECT f.label FROM measurement_fields f JOIN garment_templates t ON t.id = f.template_id WHERE t.name = ? ORDER BY f.sort_order").all(name))
      .map((x) => `${x.key}:${x.fields.length}`).join(" ");
    check("p8 sections: two-piece outfits split", secOf("Kurta Pajama (Men)") === "top:9 bottom:5" && secOf("Suit (2-Piece)") === "top:7 bottom:7"
      && secOf("Sherwani") === "top:9 bottom:6" && secOf("Co-ord Set") === "top:6 bottom:5", `${secOf("Co-ord Set")}`);
    check("p8 sections: single garments stay whole", secOf("Men's Shirt") === "all:9" && secOf("Men's Pant / Trouser") === "all:8"
      && secOf("Pajama") === "all:6" && secOf("Kids' Pant / Shorts") === "all:5", `${secOf("Men's Pant / Trouser")} | ${secOf("Pajama")}`);

    // settings:set behaviour (same upsert + per-key validation as the IPC handler)
    const setSetting = (key, value) => {
      const parsed = settingsSchema.pick({ [key]: true }).parse({ [key]: value });
      db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
        .run(key, String(parsed[key]));
    };
    setSetting("business_name", "Maniyar Tailors");
    setSetting("business_name", "Maniyar Tailors & Co");
    setSetting("theme", "dark");
    const rows = Object.fromEntries(db.prepare("SELECT key, value FROM settings").all().map((r) => [r.key, r.value]));
    check("settings upsert", rows.business_name === "Maniyar Tailors & Co" && rows.theme === "dark");
    check("business name flows into order details", o.getOrderWithDetails(order.id).business_name === "Maniyar Tailors & Co");
    let badTheme = false;
    try { setSetting("theme", "purple"); } catch { badTheme = true; }
    check("invalid setting rejected", badTheme);

    // ---------------- Phase 9: backup & restore ----------------
    const bk = await import(`${ROOT}/db/backup.js`);
    const { applyPendingRestore, pendingRestorePath } = await import(`${ROOT}/db/restore.js`);
    const zlib = await import("zlib");
    const bdir = path.join(tmp, "backups");
    const liveCustomers = db.prepare("SELECT COUNT(*) AS n FROM customers WHERE deleted_at IS NULL").get().n;
    const liveOrders = db.prepare("SELECT COUNT(*) AS n FROM orders WHERE deleted_at IS NULL").get().n;
    const t0 = new Date(2026, 9, 30, 9, 5, 7).getTime();
    const b1 = bk.createBackupFile(bdir, "manual", t0);
    check("backup: named by local time, gzipped", path.basename(b1.path) === "darzi-backup-2026-10-30_090507.db.gz"
      && fs.readFileSync(b1.path).subarray(0, 2).equals(Buffer.from([0x1f, 0x8b])) && b1.size > 0 && !fs.existsSync(`${b1.path}.partial`));
    const b1Dup = bk.createBackupFile(bdir, "manual", t0);
    check("backup: same second gets the next name, never overwrites", b1Dup.path !== b1.path && fs.existsSync(b1.path));
    const vMax = bk.currentSchemaVersion();
    check("backup: schema version is the latest migration", vMax === 6, `v=${vMax}`);
    const info1 = bk.inspectBackup(b1.path, vMax);
    check("backup: inspect counts match the live data", info1.customers === liveCustomers && info1.orders === liveOrders && info1.schema_version === 6,
      `${info1.customers}/${info1.orders}`);

    // Pruning below removes this oldest one, so later steps use a copy.
    const b1Copy = path.join(tmp, "kept-backup.db.gz");
    fs.copyFileSync(b1.path, b1Copy);
    // list + prune (other files in the folder are ignored)
    fs.writeFileSync(path.join(bdir, "notes.txt"), "keep me");
    for (let i = 1; i <= 4; i++) bk.createBackupFile(bdir, "auto", t0 + i * 86400000);
    for (let i = 1; i <= 4; i++) bk.createBackupFile(bdir, "before-restore", t0 + i * 3600000);
    const listed = bk.listBackupFiles(bdir);
    check("backup: list newest first with kinds", listed.length === 10 && listed[0].kind === "auto"
      && listed.every((b, i) => i === 0 || listed[i - 1].created_at >= b.created_at) && listed.some((b) => b.kind === "manual"));
    const removed = bk.pruneBackups(bdir, 3);
    const after = bk.listBackupFiles(bdir);
    check("backup: prune keeps newest 3 + 3 safety copies", after.filter((b) => b.kind !== "before-restore").length === 3
      && after.filter((b) => b.kind === "before-restore").length === 3 && removed.length === 4 && fs.existsSync(path.join(bdir, "notes.txt")));

    // what restore refuses
    const rejectMsg = (file) => { try { bk.inspectBackup(file, vMax); return "accepted"; } catch (e) { return e.message; } };
    const junk = path.join(tmp, "junk.db.gz");
    fs.writeFileSync(junk, Buffer.from([0x1f, 0x8b, 1, 2, 3, 4]));
    check("restore refuses a damaged file", rejectMsg(junk) === "This backup file is damaged");
    const other = path.join(tmp, "other.db");
    const otherDb = new Database(other); otherDb.exec("CREATE TABLE notes (x)"); otherDb.close();
    check("restore refuses a non-Darzi database", rejectMsg(other) === "This isn't a Darzi backup");
    fs.writeFileSync(path.join(tmp, "text.db"), "hello");
    check("restore refuses a text file", rejectMsg(path.join(tmp, "text.db")) === "This isn't a Darzi backup");
    check("restore refuses a backup from a newer app", (() => { try { bk.inspectBackup(b1Copy, 5); return false; } catch (e) { return /newer version/.test(e.message); } })());
    check("restore: missing file", rejectMsg(path.join(tmp, "nope.db.gz")) === "Backup file not found");
    const plain = path.join(tmp, "plain.db");
    fs.writeFileSync(plain, zlib.gunzipSync(fs.readFileSync(b1Copy)));
    check("restore accepts an un-zipped .db too", bk.inspectBackup(plain, vMax).orders === liveOrders);

    // stage + swap on next launch, on a stand-in database file (never the live one)
    const standIn = path.join(tmp, "standin", "darzi.db");
    fs.mkdirSync(path.dirname(standIn));
    const sDb = new Database(standIn); sDb.pragma("journal_mode = WAL");
    sDb.exec("CREATE TABLE marker (v)"); sDb.prepare("INSERT INTO marker VALUES ('today')").run(); sDb.close();
    fs.writeFileSync(`${standIn}-wal`, "");
    check("restore: nothing staged = nothing happens", applyPendingRestore(standIn) === null);
    db.prepare("INSERT INTO customers (id, name, phone, created_at, updated_at) VALUES ('after-backup', 'Added later', '9000000999', 1, 1)").run();
    bk.stageRestore(b1Copy, standIn, vMax);
    check("restore: staged next to the database", fs.existsSync(pendingRestorePath(standIn)) && !fs.existsSync(`${pendingRestorePath(standIn)}.partial`));
    const aside = applyPendingRestore(standIn, 1234);
    const restored = new Database(standIn, { readonly: true });
    const rCust = restored.prepare("SELECT COUNT(*) AS n FROM customers WHERE deleted_at IS NULL").get().n;
    const rLater = restored.prepare("SELECT COUNT(*) AS n FROM customers WHERE id = 'after-backup'").get().n;
    restored.close();
    check("restore: backup's data in place", rCust === liveCustomers && rLater === 0 && !fs.existsSync(pendingRestorePath(standIn)));
    const asideDb = new Database(aside, { readonly: true });
    check("restore: previous data kept aside (with its WAL)", aside.endsWith("darzi.db.before-restore-1234")
      && asideDb.prepare("SELECT v FROM marker").get().v === "today" && fs.existsSync(`${aside}-wal`));
    asideDb.close();
    check("restore: a refused file stages nothing", (() => { try { bk.stageRestore(junk, standIn, vMax); } catch {} return !fs.existsSync(pendingRestorePath(standIn)); })());
  } catch (e) {
    results.push(`ERROR | ${e.stack}`);
  }
  console.log("\n" + results.join("\n"));
  const fail = results.filter((r) => !r.startsWith("PASS")).length;
  console.log(`PASS=${results.length - fail} FAIL=${fail}`);
  fs.rmSync(tmp, { recursive: true, force: true });
  app.exit(fail ? 1 : 0);
});
