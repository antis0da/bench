import { browser } from "k6/browser";
import { sleep, check } from "k6";
import type { Options } from "k6/options";

export const options: Options = {
  scenarios: {
    baseline: {
      executor: "constant-vus",
      vus: Number(__ENV.UI_BASE_VUS || 2),
      duration: "6m",
      options: { browser: { type: "chromium" } },
    },
    spike: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "1m", target: Number(__ENV.UI_SPIKE_VUS || 8) },
        { duration: "1m", target: 0 },
      ],
      startTime: "2m",
      gracefulRampDown: "15s",
      options: { browser: { type: "chromium" } },
    },
  },
  thresholds: {
    browser_web_vital_lcp: [{ threshold: "p(90)<5000", abortOnFail: false }],
    browser_web_vital_ttfb: [{ threshold: "p(90)<2000", abortOnFail: false }],
    // CLS is often ~0 on static pages; keep it non-failing
    browser_web_vital_cls: [{ threshold: "p(90)<0.25", abortOnFail: false }],
  },
};

export default async function () {
  const base = (__ENV.BASE_URL as string) || "https://test.k6.io";
  const page = await browser.newPage();
  page.setDefaultNavigationTimeout(60_000);
  try {
    await page.goto(base, { waitUntil: "networkidle", timeout: 60_000 });
    sleep(0.25);
    // Simple interaction to vary timing
    const t = await page.title();
    check(t, { "title ok": (v) => (v || "").length > 0 });
    // Navigate a couple more times to build histograms
    await page.goto(base, { waitUntil: "networkidle" });
    sleep(0.2 + Math.random() * 0.2);
    await page.goto(base, { waitUntil: "networkidle" });
    sleep(0.2);
  } finally {
    await page.close();
  }
}
