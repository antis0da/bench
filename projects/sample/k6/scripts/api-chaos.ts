import http, { Response } from "k6/http";
import { sleep, check } from "k6";
import { Trend } from "k6/metrics";
import { scenario } from "k6/execution";
import type { Options } from "k6/options";

// Custom Trend exported as native histogram via your env settings
const databaseLatency = new Trend("sim_db_latency_ms");

// Tweakable via env
const BASE = (__ENV.BASE_URL as string) || "https://httpbin.org";
const STAGE_MINS = Number(__ENV.STAGE_MINS || 8); // baseline total minutes

export const options: Options = {
  scenarios: {
    baseline: {
      executor: "constant-arrival-rate",
      rate: Number(__ENV.RATE_BASE || 30),
      timeUnit: "1s",
      duration: `${STAGE_MINS}m`,
      preAllocatedVUs: Number(__ENV.VUS_BASE || 40),
      maxVUs: Number(__ENV.MAX_VUS_BASE || 200),
      gracefulStop: "30s",
    },
    spike: {
      executor: "ramping-arrival-rate",
      startRate: Number(__ENV.RATE_SPIKE_START || 5),
      timeUnit: "1s",
      preAllocatedVUs: Number(__ENV.VUS_SPIKE || 150),
      maxVUs: Number(__ENV.MAX_VUS_SPIKE || 600),
      stages: [
        { duration: "1m", target: Number(__ENV.RATE_SPIKE_MID || 100) },
        { duration: "1m", target: Number(__ENV.RATE_SPIKE_PEAK || 280) },
        { duration: "1m", target: Number(__ENV.RATE_SPIKE_MID || 100) },
        { duration: "1m", target: Number(__ENV.RATE_SPIKE_END || 20) },
      ],
      startTime: "1m",
      gracefulStop: "30s",
    },
    errorBurst: {
      executor: "constant-arrival-rate",
      rate: Number(__ENV.RATE_ERR || 20),
      timeUnit: "1s",
      duration: "5m",
      preAllocatedVUs: Number(__ENV.VUS_ERR || 40),
      maxVUs: Number(__ENV.MAX_VUS_ERR || 200),
      startTime: "2m",
      gracefulStop: "30s",
    },
  },
  thresholds: {
    http_req_failed: [{ threshold: "rate<0.25", abortOnFail: false }],
    http_req_duration: [{ threshold: "p(95)<5000", abortOnFail: false }],
    sim_db_latency_ms: [{ threshold: "p(95)<2500", abortOnFail: false }],
  },
};

function pick<T>(xs: Array<[T, number]>): T {
  const total = xs.reduce((a, [, w]) => a + w, 0);
  let r = Math.random() * total;
  for (const [value, weight] of xs) {
    r -= weight;
    if (r <= 0) return value;
  }
  const last = xs.at(-1);
  if (!last) {
    throw new Error("xs is empty");
  }
  return last[0];
}

function sampleDatabaseLatencyMs(): number {
  const r = Math.random();
  if (r < 0.7) return 8 + Math.random() * 20; // fast mode
  if (r < 0.95) return 120 + Math.random() * 300; // medium
  return 1200 + Math.random() * 2000; // tail
}

export default function (): void {
  const name = scenario.name;
  let url = `${BASE}/status/200`;
  let tags: Record<string, string> = { scenario: name };

  if (name === "baseline") {
    // 75% /anything, 20% /delay/{0..2}, 5% /status/500
    const choice = pick<"anything" | "delay" | "fail">([
      ["anything", 15],
      ["delay", 4],
      ["fail", 1],
    ]);
    if (choice === "anything") {
      url = `${BASE}/anything`;
      tags.endpoint = "anything";
    } else if (choice === "delay") {
      const d = Math.floor(Math.random() * 3);
      url = `${BASE}/delay/${d}`;
      tags.endpoint = "delay";
      tags.delay = String(d);
    } else {
      url = `${BASE}/status/500`;
      tags.endpoint = "status";
      tags.force = "500";
    }
  }

  if (name === "spike") {
    // Focus on latency-heavy path during spikes
    url = `${BASE}/delay/1`;
    tags.endpoint = "delay";
    tags.delay = "1";
  }

  if (name === "errorBurst") {
    // Normal traffic with periodic failure bursts every ~20s
    const t = Math.floor(Date.now() / 1000);
    const burst = t % 40 < 20; // 20s on / 20s off
    if (burst && Math.random() < 0.7) {
      url = `${BASE}/status/500`;
      tags.endpoint = "status";
      tags.force = "500";
    } else {
      url = `${BASE}/anything`;
      tags.endpoint = "anything";
    }
  }

  const response: Response = http.get(url, { tags });
  check(response, { "status<500": (r) => r.status < 500 });

  // Simulated DB latency as separate Trend (native histogram via env)
  databaseLatency.add(sampleDatabaseLatencyMs(), tags);

  sleep(Math.random() * 0.2);
}
