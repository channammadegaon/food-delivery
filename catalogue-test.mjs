import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { shops, suggestionsIndia, dishes, categories } from "./data.ts";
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
  for (const c of categories)
    assert(shops.some((s) => s.menu.some((id) => dishes[id].section === c)));
  for (const width of [390, 1440]) {
    const p = await b.newPage({ viewport: { width, height: 844 } });
    p.setDefaultTimeout(4000);
    const click = async (t) => p.getByText(t, { exact: true }).first().click();
    await p.goto(url);
    const input = p.getByLabel("City or PIN code");
    const use = p.getByRole("button", { name: "Use location" });
    const open = async () => p.locator(".place").click();
    const choose = async (area) => {
      await open();
      await input.fill(area);
      await use.click();
      assert.equal(
        await p.locator(".place span").textContent(),
        area.replace(/^(\d{3}) (\d{3})$/, "$1$2"),
      );
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    };
    await open();
    for (const bad of [
      "",
      "000000",
      "012345",
      "12345",
      "1234567",
      "abc123",
      "---",
      "  ",
    ]) {
      await input.fill(bad);
      assert(await use.isDisabled());
    }
    await p.getByRole("button", { name: "Close" }).click();
    for (const area of [
      ...suggestionsIndia,
      "मुंबई",
      "ಬೆಂಗಳೂರು",
      "Thiruvananthapuram",
      "Port Blair",
      "411 001",
      "791001",
      "Koramangala",
    ]) {
      await choose(area);
      assert.deepEqual(
        (await p.locator(".shop h3").allTextContents()).sort(),
        shops.map((s) => s.name).sort(),
      );
      assert.equal(await p.locator(".cats button").count(), categories.length);
    }
    for (const s of shops) {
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
    const multi = shops[0];
    await choose("Jaipur");
    await click(multi.name);
    await click("ADD +");
    if (dishes[multi.menu[0]].extra) await p.locator("dialog .primary").click();
    await click("View cart →");

    await p.getByLabel("Street address").fill("Demo 22");
    await choose("400001");
    assert.equal(await p.getByLabel("Street address").inputValue(), "");
    assert(await p.locator(".paybar .primary").isDisabled());
    await choose("Jaipur");
    assert.equal(await p.getByLabel("Street address").inputValue(), "Demo 22");
    await p.getByLabel("Street address").fill("Demo 22");
    assert(await p.locator(".paybar .primary").isEnabled());
    assert.equal(await p.locator(".checkout .line").count(), 1);
    await p.locator(".paybar .primary").click();
    await p.getByText("Demo 22, Jaipur", { exact: false }).first().waitFor();
    await p.reload();
    await p.getByText("Demo 22, Jaipur", { exact: false }).first().waitFor();
    console.log("India locations, menus, cart availability passed at", width);
    await p.close();
  }
} finally {
  await b.close();
}
