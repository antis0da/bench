# k6 Simple Stack — Load + Browser testing with Docker Compose & Makefile

Spin up **Prometheus + Grafana**, then run **k6** API tests and **k6/browser** UI tests either:

- **containerized** (headless, great for CI), or
- **locally** (headed Chromium you can _see_).

This setup **honors scripted scenarios** by default (no `--vus/--duration` overrides). You **tweak behavior** via env knobs that your TypeScript test files read (e.g., `STAGE_MINS`, `RATE_BASE`, `UI_BASE_VUS`, …).

## 🧱 Project layout

```text
.
├─ docker-compose.yml
├─ Makefile
├─ grafana/
│  ├─ dashboards/
│  │  └─ k6-dashboard-native-only.json   # native histograms only
│  └─ provisioning/
│     ├─ dashboards/provider.yml
│     └─ datasources/datasource.yml
├─ prometheus/
│  └─ prometheus.yml
└─ projects/
   └─ sample/
      └─ k6/
         ├─ scripts/
         │  ├─ api-chaos.ts          # multi-scenario: baseline + spike + error bursts
         │  ├─ api-soak.ts           # step-up → recover → stabilize
         │  ├─ smoke.ts              # API/http smoke
         │  ├─ ui-ramp-journey.ts    # browser: ramping-vus journey
         │  └─ ui-smoke.ts           # browser smoke
         ├─ results/                 # k6 --summary-export output
         └─ artifacts/               # screenshots on fail, etc.
```

## ✅ Prerequisites

- Docker & Docker Compose plugin
- `make`
- (optional, for **headed** UI runs) Local k6 ≥ 0.52 with browser support
  - macOS (Homebrew): `brew install k6` or `brew upgrade k6`

## 🚀 Start the stack (Prometheus + Grafana)

```bash
make stack-up
# Grafana:    http://localhost:3000  (admin / admin)
# Prometheus: http://localhost:9090
```

## ▶️ Run tests — containerized (recommended first)

These respect the scenarios defined **inside your TS scripts**.

```bash
# API test
make k6api PROJECT=sample SCRIPT=api-chaos.ts BASE_URL=https://httpbin.org

# Browser test (headless in container)
make k6ui PROJECT=sample UI_SCRIPT=ui-ramp-journey.ts BASE_URL=https://test.k6.io HEADLESS=true
```

### Tweaking authored scenarios (no CLI overrides)

Pass env knobs that your TS files read via `__ENV` (the Makefile forwards them as `--env`):

- **api-chaos.ts**
  - `STAGE_MINS` — baseline duration (minutes)
  - `RATE_BASE`, `VUS_BASE`, `MAX_VUS_BASE`
  - `RATE_SPIKE_START/MID/PEAK/END`, `VUS_SPIKE`, `MAX_VUS_SPIKE`
  - `RATE_ERR`, `VUS_ERR`, `MAX_VUS_ERR`
- **api-soak.ts**
  - `START`, `VUS`, `MAX_VUS` (executor preallocation), stages are in the file
- **ui-\*.ts**
  - `UI_BASE_VUS`, `UI_SPIKE_VUS`

**Examples**

```bash
# Longer baseline, gentler rate, stronger spike — still the same multi-scenario plan
make k6api SCRIPT=api-chaos.ts BASE_URL=https://httpbin.org     STAGE_MINS=12 RATE_BASE=20 RATE_SPIKE_PEAK=320

# Browser: ramp journey with more load
make k6ui UI_SCRIPT=ui-ramp-journey.ts BASE_URL=https://test.k6.io UI_BASE_VUS=3
```

## 🖥️ Local runs (headed k6 on your machine)

Local targets already mirror the Prometheus remote-write flags used in Compose (native histograms, stale markers, 1s push).

```bash
make k6api-local  PROJECT=sample SCRIPT=api-soak.ts BASE_URL=https://httpbin.org
make k6ui-local   PROJECT=sample UI_SCRIPT=ui-ramp-journey.ts BASE_URL=https://test.k6.io
```

## 🐳 Direct Docker (no Compose)

One-off containers with `/projects` bind-mounted.

```bash
make k6api-direct PROJECT=sample SCRIPT=api-chaos.ts BASE_URL=https://httpbin.org
make k6ui-direct  PROJECT=sample UI_SCRIPT=ui-ramp-journey.ts BASE_URL=https://test.k6.io
```

## 📊 Grafana — native histograms only

Import the “**K6 – Quick Overview (Native hist only)**” dashboard and set time range to **Last 30m**.

- HTTP p95: `histogram_quantile(0.95, sum(rate(k6_http_req_duration_seconds[15s])))`
- RPS: `increase(k6_http_reqs_total[15s]) / 15`
- VUs: `max_over_time(k6_vus[15s])`
- Browser LCP/TTFB/CLS: `k6_browser_web_vital_lcp_seconds`, `..._ttfb_seconds`, `..._cls_score`
- Custom Trend example: `k6_sim_db_latency_ms`

You can download the dashboard JSON we ship with this repo (or use your own variant).

## 🧩 Notes & conventions

- **Do not pass** `--vus/--duration` when your script defines `options.scenarios`; it replaces your scripted plan with a single default scenario.
- Tags syntax (repeatable): `--tag key=value`, e.g. `EXTRA='--tag env=local --tag kind=browser'`.
- Artifacts & summaries:
  - Screenshots on failure → `projects/<proj>/k6/artifacts`
  - JSON summaries → `projects/<proj>/k6/results/*.json`

## 🩹 Troubleshooting

- **No data in Grafana**: keep the dashboard on _Last 30m_ and run for ≥ 60–120s; explore queries like
  - `increase(k6_http_reqs_total[15s]) / 15`
  - `histogram_quantile(0.95, sum(rate(k6_http_req_duration_seconds[15s])))`
- **Threshold exits (code 99)**: our scripts use `abortOnFail:false`, so runs complete but exit 99 if SLOs were missed. While exploring charts you can add `EXTRA='--no-thresholds'`.
- **Top-level `gracefulStop` warning**: move it inside each scenario’s executor block.

## 🧪 Scaffold a new project

```bash
make new-project NAME=myproj
# copies TS templates into projects/myproj/k6/scripts
```

## 💚 direnv & .env usage (optional, makes commands shorter)

- **direnv** is a small tool that automatically loads/unloads environment variables when you `cd` into a directory.
- An **`.envrc`** file (at the repo root) is a tiny shell script that direnv executes. Ours loads your `.env` and exports a few defaults.
- Workflow:
  1. Install direnv (macOS: `brew install direnv`), hook it into your shell per its post-install message.
  2. Put your favorite tweaks in `.env` (we include a `.env.example`).
  3. Run `direnv allow` once in the repo. Now every time you `cd` here, vars are loaded.

With that, you can run super-short commands like:

```bash
make k6api SCRIPT=api-chaos.ts
make k6ui  UI_SCRIPT=ui-ramp-journey.ts
```
