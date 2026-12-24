import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { shops, areas, dishes, categories, featured } from "./data.ts";
const b = await chromium.launch({ channel: "chrome" });
try {
  const url = pathToFileURL("dist/index.html").href;
  for (const s of shops) {
    assert(Object.keys(s.delivery).length);
    assert(
      s.menu.length >= 8 &&
        s.menu.length <= 10 &&
        s.menu.length === new Set(s.menu).size,
    );
    assert(
      s.menu.every((id) => dishes[id]?.description && dishes[id].price > 0),
    );
  }
  assert.equal(new Set(shops.flatMap((s) => s.menu)).size, dishes.length);
  for (const area of areas) {
    const nearby = shops.filter((s) => s.delivery[area]);
    assert(featured[area].every((i) => shops[i].delivery[area]));
    for (const c of categories)
      assert(
        nearby.some((s) => s.menu.some((id) => dishes[id].section === c)),
        area + " " + c,
      );
  }
  for (const width of [390, 1440]) {
    const p = await b.newPage({ viewport: { width, height: 844 } });
    p.setDefaultTimeout(4000);
    const click = async (t) => p.getByText(t, { exact: true }).first().click();
    await p.goto(url);
    for (const area of areas) {
      await p.locator(".place").click();
      await p.locator(".choice").filter({ hasText: area }).click();
      assert.deepEqual(
        (await p.locator(".shop h3").allTextContents()).sort(),
        shops
          .filter((s) => s.delivery[area])
          .map((s) => s.name)
          .sort(),
      );
      assert.equal(await p.locator(".cats button").count(), categories.length);
    }
    for (const [i, s] of shops.entries()) {
      await p.locator(".place").click();
      await p
        .locator(".choice")
        .filter({ hasText: Object.keys(s.delivery)[0] })
        .click();
      await click(s.name);
      await p.locator("article").first().waitFor();
      assert.equal(
        await p.locator("article .description").count(),
        s.menu.length,
      );
      assert(
        await p.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            Array.from(document.querySelectorAll("article")).every(
              (e) => e.scrollWidth <= e.clientWidth + 1,
            ),
        ),
      );
      await click("Restaurants");
    }
    const multi = shops.find((s) => areas.some((a) => !s.delivery[a]));
    const [local] = Object.keys(multi.delivery),
      away = areas.find((a) => !multi.delivery[a]);
    const area = async (a) => {
      await p.locator(".place").click();
      await p.locator(".choice").filter({ hasText: a }).click();
    };
    await area(local);
    await click(multi.name);
    await click("ADD +");
    if (dishes[multi.menu[0]].extra) await p.locator("dialog .primary").click();
    await click("View cart →");
    await area(away);
    await p.getByLabel("Street address").fill("Demo 22");
    assert(await p.locator(".paybar .primary").isDisabled());
    await area(local);
    await p.getByLabel("Street address").fill("Demo 22");
    assert(await p.locator(".paybar .primary").isEnabled());
    assert.equal(await p.locator(".checkout .line").count(), 1);
    console.log("All localities, menus, cart availability passed at", width);
    await p.close();
  }
} finally {
  await b.close();
}
