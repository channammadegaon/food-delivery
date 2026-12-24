import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
const out = process.env.SHOTS || "screenshots";
mkdirSync(out, { recursive: true });
try {
  await Promise.all(
    [320, 390, 768, 1024, 1440].map(async (width) => {
      const mobile = width < 500,
        device = mobile ? "Mobile" : "Desktop";
      const p = await browser.newPage({
        viewport: { width, height: mobile ? 844 : 960 },
        isMobile: mobile,
        hasTouch: mobile,
      });
      p.setDefaultTimeout(5000);
      await p.goto(pathToFileURL("dist/index.html").href);
      await p.evaluate(() => document.fonts.ready);
      const shot = async (name) => {
        await p.mouse.move(0, 0);
        await p.waitForTimeout(300);
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        if ([390, 1440].includes(width))
          await p.screenshot({
            path: out + "/" + name + "-" + device + ".png",
          });
      };
      const click = async (t) => {
        const el =
          typeof t === "string" ? p.getByText(t, { exact: true }).first() : t;
        await (mobile ? el.tap() : el.click());
      };
      const button = (name) => p.getByRole("button", { name, exact: true });
      const q = p.getByRole("searchbox"),
        address = p.getByLabel("Street address");
      await shot("Home");
      if (mobile) {
        await click(button("More food categories"));
        await p.waitForTimeout(550);
        await click(button("Previous food categories"));
        await p.waitForTimeout(550);
      }
      await q.fill("burgers");
      await q.press("Enter");
      await p.locator(".shop").first().waitFor();
      await shot("Results");
      const results = await p.locator(".shop").allInnerTexts();
      assert(results.length > 0);
      await click("Clear all");
      await click("Burgers");
      assert.deepEqual(await p.locator(".shop").allInnerTexts(), results);
      await click("Clear all");
      await q.fill("dos");
      await click("Pure Veg");
      assert.equal(
        await button("Pure Veg").getAttribute("aria-pressed"),
        "true",
      );
      await shot("Filter");
      await click("Clear all");
      await q.fill("dos");
      await click(p.locator(".shop").first());
      await p.locator("article").first().waitFor();
      await p
        .getByRole("img", { name: "Vegetarian", exact: true })
        .first()
        .waitFor();
      const add = button("Add Masala Dosa");
      await click(add);
      await click("Extra ghee + ₹20");
      await click("Add to cart · ₹140");
      await click(add);
      await click("Add to cart · ₹120");
      await click(button("Increase Masala Dosa, Extra ghee"));
      await p.locator(".variants").scrollIntoViewIfNeeded();
      if (mobile) await p.evaluate(() => window.scrollTo(0, 185));
      await shot("Quantities");
      await click("View cart →");
      await click(button("Profile"));
      await click("Add address");
      await address.fill("A");
      assert(await button("Save and use address").isDisabled());
      await address.fill("Flat 4, Demo Apartments");
      await click("Save and use address");
      await click(button("Cart"));
      await address.fill("F");
      await click("Card");
      await address.blur();
      await shot("Validation");
      assert(await p.locator(".paybar button").isDisabled());
      await click(button("Profile"));
      await p.getByText("Flat 4, Demo Apartments", { exact: true }).waitFor();
      await click(button("Cart"));
      assert.equal(await address.inputValue(), "Flat 4, Demo Apartments");
      await address.fill("Flat 7, Demo Apartments");
      await p.reload();
      assert.equal(await address.inputValue(), "Flat 7, Demo Apartments");
      assert(await p.getByLabel("Card", { exact: true }).isChecked());
      if (mobile)
        await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
      await shot("Payment");
      await click("Place demo order · ₹430");
      await p.getByRole("heading", { name: "Order placed" }).waitFor();
      await click(button("Profile"));
      await p.getByText("Flat 7, Demo Apartments", { exact: true }).waitFor();
      console.log(width, "passed");
      await p.close();
    }),
  );
} finally {
  await browser.close();
}
