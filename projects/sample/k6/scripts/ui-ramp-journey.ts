import { browser } from "k6/browser";
import { sleep, check } from "k6";
import type { Options } from "k6/options";

export const options: Options = {
  scenarios: {
    ramp_vus: {
      executor: "ramping-vus",
      startVUs: 1,
      stages: [
        { duration: "2m", target: 3 },
        { duration: "4m", target: 6 },
        { duration: "2m", target: 2 },
      ],
      gracefulRampDown: "30s",
      options: { browser: { type: "chromium" } },
    },
  },
  thresholds: {
    // Only for guidance, won't abort
    browser_web_vital_lcp: [{ threshold: "p(90)<5000", abortOnFail: false }],
    browser_web_vital_ttfb: [{ threshold: "p(90)<2000", abortOnFail: false }],
  },
};

export default async function () {
  const base = (__ENV.BASE_URL as string) || "https://test.k6.io";
  const page = await browser.newPage();
  try {
    // Do multiple navigations per iteration to generate more samples
    for (let index = 0; index < 3; index++) {
      await page.goto(base, { waitUntil: "networkidle" });
      sleep(0.3 + Math.random() * 0.2);
      const title = await page.title();
      check(title, { "title non-empty": (t) => (t || "").length > 0 });
    }
  } finally {
    await page.close();
  }
}
