import http, { Response } from "k6/http";
import { check, sleep } from "k6";
import type { Options } from "k6/options";

export const options: Options = {
  thresholds: {
    http_req_duration: ["p(95)<1000", "p(99)<2500"],
    checks: ["rate>0.99"],
  },
};

const BASE: string = (__ENV.BASE_URL as string) || "https://httpbin.org";

export default function (): void {
  const response: Response = http.get(`${BASE}/status/200`);
  check(response, { "status is 200": (r) => r.status === 200 });
  sleep(0.2);
}
