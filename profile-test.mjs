import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [320, 390, 1440]) {
    const p = await b.newPage({
      viewport: { width, height: 844 },
      hasTouch: width < 500,
    });
    p.setDefaultTimeout(2500);
    await p.goto(pathToFileURL("dist/index.html").href);
    const click = async (name) => {
      const l = p.getByRole("button", { name, exact: true });
      await (width < 500 ? l.tap() : l.click());
    };
    const field = p.getByLabel("Street address");
    await click("Profile");
    await click("Add address");
    await field.fill("Demo 1");
    await click("Save and use address");
    await click("Edit");
    await field.fill("Demo 2");
    await click("Close");
    await p.getByText("Demo 1").waitFor();
    await click("Edit");
    await field.fill("Demo 3");
    await click("Save changes");
    await p.reload();
    await p.getByText("Demo 3").waitFor();
    await click("Delete");
    await click("Cancel");
    await click("Delete");
    await click("Confirm delete");
    await p.getByText("No saved addresses yet").waitFor();
    await click("Restaurants");
    const q = p.getByRole("searchbox");
    await q.fill("dos");
    await click("Masala Dosa Dish");
    await p.locator(".shop").first().waitFor();
    assert.equal(await p.locator(".cats").count(), 0);
    await click("Clear all");
    await q.focus();
    await click("Clear history");
    assert.equal(await p.locator(".suggestions").count(), 0);
    await q.fill("sushi");
    await click("Browse restaurants");
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log("Passed", width);
    await p.close();
  }
} finally {
  await b.close();
}
