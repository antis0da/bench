import http from "k6/http";
import { sleep, check } from "k6";
import type { Options } from "k6/options";

const BASE = (__ENV.BASE_URL as string) || "https://httpbin.org";

export const options: Options = {
  scenarios: {
    soak: {
      executor: "ramping-arrival-rate",
      startRate: Number(__ENV.START || 5),
      timeUnit: "1s",
      preAllocatedVUs: Number(__ENV.VUS || 80),
      maxVUs: Number(__ENV.MAX_VUS || 400),
      stages: [
        { duration: "3m", target: 20 },
        { duration: "3m", target: 50 },
        { duration: "4m", target: 120 }, // climb
        { duration: "3m", target: 50 }, // recover
        { duration: "3m", target: 80 }, // stabilize at mid
      ],
      gracefulStop: "45s",
    },
  },
  thresholds: {
    http_req_failed: [{ threshold: "rate<0.15", abortOnFail: false }],
    http_req_duration: [{ threshold: "p(95)<3500", abortOnFail: false }],
  },
};

export default function () {
  // Even distribution between cheap and costly endpoints
  const slow = Math.random() < 0.5;
  const path = slow ? "/delay/1" : "/anything";
  const response = http.get(`${BASE}${path}`, {
    tags: { endpoint: slow ? "delay" : "anything" },
  });
  check(response, { ok: (r) => r.status === 200 });
  sleep(Math.random() * 0.2);
}
