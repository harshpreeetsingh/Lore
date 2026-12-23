const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { spawn } = require("child_process");
(async () => {
  const servers = [
    spawn(process.execPath, ["server.mjs"], {
      env: {
        ...process.env,
        LORE_DB: ":memory:",
        LORE_OFFLINE: process.env.LORE_TEST_OFFLINE || "0",
      },
    }),
  ];
  let b;
  try {
    b = await chromium.launch({ channel: "chrome" });
    for (let width of [320, 390, 768, 1280]) {
      let p = await b.newPage({ viewport: { width, height: 860 } });
      p.setDefaultTimeout(4500);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      const check = async (name) => {
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          name,
        );
        if (process.env.UPDATE_PREVIEWS && width === 1280) {
          await p.waitForTimeout(600);
          await p.screenshot({ path: "preview.png" });
        }
        console.log(name, width, "fit");
      };
      await p.goto(
        "http://127.0.0.1:7421/#title=Train&url=https://example.org",
      );
      await p.fill("textarea", "Train schedules for commuters");
      await p.click("#entry button:last-of-type:not(#cancel)");
      await p.waitForSelector("article");
      await check("Lore");
      await p.fill(
        "#search input",
        process.env.LORE_TEST_OFFLINE ? "Train" : "railway journeys",
      );
      await p.click("#search button");
      await p
        .getByText(
          process.env.LORE_TEST_OFFLINE
            ? /Keywords only/
            : /Meaning \+ keywords/,
        )
        .waitFor();
      assert.equal(await p.locator("article").count(), 1);
      p.on("dialog", (d) => d.accept());
      await p.getByText("Forget", { exact: true }).click();
      await p.waitForSelector("article", { state: "detached" });
      assert.deepEqual(errors, []);
      await p.close();
    }
  } finally {
    servers.forEach((s) => s.kill());
    await b?.close();
  }
})();
