import { browser } from "k6/browser";
import { check } from "k6";
import type { Options } from "k6/options";

export const options: Options = {
  scenarios: {
    ui: {
      executor: "shared-iterations",
      vus: 1,
      iterations: 2,
      maxDuration: "1m",
      options: { browser: { type: "chromium" } },
    },
  },
  thresholds: {
    browser_web_vital_lcp: ["p(90)<4000"],
  },
};

export default async function () {
  const base: string = (__ENV.BASE_URL as string) || "https://test.k6.io";
  const artifacts: string =
    (__ENV.ARTIFACTS_DIR as string) || "/projects/sample/k6/artifacts";

  const page = await browser.newPage();

  try {
    await page.goto(base, { waitUntil: "networkidle" });
    const title = await page.title();
    const ok = check(title, {
      "has non-empty title": (t) => (t || "").length > 0,
    });
    if (!ok) {
      await page.screenshot({ path: `${artifacts}/ui-smoke-fail.png` });
    }
  } finally {
    await page.close();
  }
}
