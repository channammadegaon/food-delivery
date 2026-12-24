import { chromium } from "playwright";
import { shops, dishes } from "./data.ts";
import assert from "node:assert/strict";
import { build } from "vite";
import { mkdirSync } from "node:fs";
process.env.VITE_SUPABASE_URL = "https://example.invalid";
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_localtest";
await build({ build: { outDir: "test-dist" } });
mkdirSync("screenshots", { recursive: true });
const stores = shops.map(({ menu, ...info }, id) => ({
  id,
  info,
  delivery_fee: 30,
}));
const items = shops.flatMap((s, shop) =>
  s.menu.map((dish, position) => ({
    shop,
    dish,
    position,
    details: dishes[dish],
    price: dishes[dish].price,
    available: true,
    extra_price: 20,
  })),
);
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1440]) {
    const p = await b.newPage({ viewport: { width, height: 900 } });
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => console.error(e.message));
    let profile = { addresses: {}, cart: { shop: -1, lines: [] }, revision: 0 },
      orders = [];
    const user = {
      id: "11111111-1111-4111-8111-111111111111",
      email: "demo@example.invalid",
      role: "authenticated",
    };
    await p.route("**/*", async (r) => {
      const req = r.request(),
        u = new URL(req.url());
      if (u.hostname === "localhost")
        return r.fulfill({
          path: "test-dist/index.html",
          contentType: "text/html",
        });
      if (u.hostname !== "example.invalid") return r.abort();
      const k = u.pathname.split("/").at(-1),
        m = req.method();
      let data =
        {
          restaurants: stores,
          menu_items: items,
          staff: [{ shop: 0 }],
          customer_state: profile,
          orders,
          user,
          token: {
            access_token: "local.test.only",
            refresh_token: "test",
            expires_in: 3600,
            user,
            token_type: "bearer",
          },
        }[k] ?? {};
      if (m === "PATCH" && k === "customer_state")
        data = profile = {
          ...profile,
          ...req.postDataJSON(),
          revision: profile.revision + 1,
        };
      if (m === "POST" && k === "orders") {
        data = {
          ...req.postDataJSON(),
          created_at: new Date().toISOString(),
          id: "demo",
          status: 0,
        };
        assert.deepEqual(profile.cart.lines, data.lines);
        orders.push(data);
        profile.cart = { shop: -1, lines: [] };
      }
      if (m === "PATCH" && k === "orders")
        data = Object.assign(orders[0], req.postDataJSON());
      if (m === "PATCH" && k === "menu_items")
        data = { ...items[0], ...req.postDataJSON() };
      await r.fulfill({
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Headers": "*",
          "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
        },
        json: data,
      });
    });
    await p.goto("http://localhost:4444/");
    const click = (t) => p.getByText(t, { exact: true }).first().click();
    await p.getByLabel("Profile", { exact: true }).click();
    await p.getByLabel("Email").fill(user.email);
    await p.getByLabel("Password").fill("testing-only");
    await p.getByRole("button", { name: "Sign in" }).click();
    await p.getByText("Restaurant dashboard").waitFor();
    await click("Restaurants");
    await click("Dosa Club");
    await click("ADD +");
    await click("Add to cart · ₹120");
    await click("View cart →");
    await p.getByLabel("Street address").fill("Flat 12, Demo Road");
    await click("Place demo order · ₹150");
    await p.getByText("Updates come from the restaurant.").waitFor();
    await p.getByLabel("Profile", { exact: true }).click();
    await click("Restaurant dashboard");
    await p.getByText("Accept order").waitFor();
    await p.screenshot({ path: "screenshots/staff" + width + ".png" });
    await click("Accept order");
    await click("Send for delivery");
    await click("Mark delivered");
    await p.getByText("Delivered · ₹150").waitFor();
    await p.locator("input[name=price]").first().fill("130");
    await click("Save Masala Dosa");
    await p.getByText("Menu saved.", { exact: false }).waitFor();
    assert.equal(orders[0].status, 3);
    console.log("Customer and restaurant mocked UI passed", width);
    await p.close();
  }
} finally {
  await b.close();
}
