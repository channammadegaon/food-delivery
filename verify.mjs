import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1360, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 870 } });
    page.setDefaultTimeout(2200);
    page.on("pageerror", console.error);
    await page.goto("file://" + process.cwd() + "/dist/index.html");
    const click = (t) => page.getByText(t, { exact: true }).first().click();
    const shot = async (s) => {
      await page.waitForTimeout(200);
      await page.screenshot({ path: "screenshots/" + s + width + ".png" });
      if (
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        throw Error("overflow " + width + s);
    };
    await shot("home");
    await click("Dosa Club");
    await shot("menu");
    await click("ADD +");
    await click("Extra ghee + ₹20");
    await click("Add to cart · ₹140");
    await click("Restaurants");
    await click("Slice Yard");
    await click("ADD +");
    await page.getByLabel("Close").click();
    await page.getByLabel("Cart", { exact: true }).click();
    await page.getByLabel("Street address").fill("Demo 4");
    await shot("cart");
    await click("Place demo order · ₹170");
    await click("Order placed");
    await page.reload();
    await click("Order placed");
    await page.getByLabel("Profile").click();
    await click("Order history");
    console.log("passed", width);
    await page.close();
  }
} finally {
  await browser.close();
}
