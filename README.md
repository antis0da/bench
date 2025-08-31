# k6 Simple Stack — **Load + Browser** testing with Docker Compose & Makefile

Spin up **Prometheus + Grafana**, then run **k6** API tests and **k6/browser** UI tests either:

- **containerized** (headless, great for CI), or
- **locally** (headed Chromium you can _see_ on your desktop).

Everything is one command away.

## 🧱 Project layout

```shell
.
├─ docker-compose.yml
├─ Makefile
├─ grafana/
│  ├─ dashboards/k6-quick-overview.json
│  └─ provisioning/
│     ├─ dashboards/provider.yml
│     └─ datasources/datasource.yml
├─ prometheus/
│  └─ prometheus.yml
└─ projects/
   └─ sample/
      └─ k6/
         ├─ scripts/
         │  ├─ smoke.ts         # API/http smoke
         │  └─ ui-smoke.ts      # k6/browser smoke
         ├─ results/            # k6 --summary-export target
         └─ artifacts/          # screenshots on fail, etc.
```

## ✅ Prerequisites

- Docker & Docker Compose plugin
- `make`
- (optional, for headed UI runs) Local k6 ≥ 0.52 with browser support
  - macOS (Homebrew): brew install k6 or brew upgrade k6

## 🚀 Quick start

### Start the stack (Prometheus + Grafana):

```shell
make stack-up
make k6api PROJECT=sample SCRIPT=smoketts VUS=20 DURATION=1m BASE_URL=https://httpbin.org EXTRA='--tag env=local --tag service=demo'
make k6ui  PROJECT=sample BASE_URL=https://test.k6.io EXTRA='--tag env=local --tag kind=browser'
make k6ui-local PROJECT=sample BASE_URL=https://test.k6.io EXTRA='--tag env=local --tag kind=browser'
```

### API test (containerized, headless):

```shell
make k6api PROJECT=sample SCRIPT=smoke.ts VUS=20 DURATION=1m \
  BASE_URL=https://httpbin.org \
  EXTRA='--tag env=local --tag service=demo'
```

### Browser test (containerized, headless):

```shell
make k6ui PROJECT=sample \
  BASE_URL=https://test.k6.io \
  EXTRA='--tag env=local --tag kind=browser'
```

### Browser test (headed, local k6 you can see):

```shell
make k6ui-local PROJECT=sample BASE_URL=https://test.k6.io \
  EXTRA='--tag env=local --tag kind=browser'
```

### Tear down / reset

```shell
make stack-down   # stop containers
make stack-wipe   # stop + remove named volumes
```

## 🧰 Make targets (cheat sheet)

Add these to .PHONY:

```makefile
.PHONY: stack-up stack-down stack-wipe k6api k6ui k6api-local k6ui-local k6api-smoke k6api-load k6ui-smoke new-project k6api-direct k6ui-direct
```

### Stack

```shell
# start Prometheus + Grafana
make stack-up
# stop stack
make stack-down
# stop + remove named volumes (full reset)
make stack-wipe
```

### Containerized runs (CI-friendly)

```shell
# API test (uses k6-api service)
make k6api
# Browser test, headless (uses k6-browser)
make k6ui
```

### Flags you can pass:

```shell
PROJECT (default sample)
SCRIPT (default smoke.ts)
VUS (default 10)
DURATION (default 30s)
BASE_URL (API/UI)
HEADLESS=true|false (applies to k6ui; default true)
EXTRA='--tag env=local --tag foo=bar ...' (freeform k6 flags)
```

### Local (headed) runs — you'll see a real Chromium window

```shell
make k6ui-local PROJECT=sample BASE_URL=https://test.k6.io
make k6api-local PROJECT=sample SCRIPT=smoke.ts BASE_URL=https://httpbin.org
```

### Handy presets

- `make k6api-smoke` - `VUS=5 DURATION=15s`, tags `profile=smoke`
- `make k6api-load` - `VUS=50 DURATION=2m`, tags `profile=load`
- `make k6ui-smoke` – quick UI smoke against `https://test.k6.io`

### Scaffold a new project

```shell
# creates projects/myproj/k6/{scripts,results,artifacts} and copies sample scripts
make new-project NAME=myproj
```

### Raw docker (optional)

```shell
make k6api-direct
make k6ui-direct
```

## 🧪 Examples

### API load (containerized)

```shell
make k6api PROJECT=sample SCRIPT=smoke.ts VUS=30 DURATION=90s \
BASE_URL=https://httpbin.org \
EXTRA='--tag env=local --tag service=demo --tag profile=load'
```

### Browser smoke (containerized, headless)

```shell
make k6ui PROJECT=sample \
BASE_URL=https://test.k6.io \
EXTRA='--tag env=local --tag kind=browser --tag profile=smoke'
# Artifacts: projects/sample/k6/artifacts
# Summary  : projects/sample/k6/results/ui-smoke.json
```

### Browser (headed, local)

```shell
make k6ui-local PROJECT=sample \
BASE_URL=https://test.k6.io \
EXTRA='--tag env=local --tag kind=browser'
```

## 📊 Grafana

Dashboard “K6 – Quick Overview” has HTTP p95, RPS, VUs, and LCP/CLS/TTFB p90.

## 🧩 Notes & conventions

- Tags syntax: k6 expects `--tag key=value` and repeat the flag for multiples:

```shell
EXTRA='--tag env=local --tag kind=browser'
```

- Scenarios vs global flags: if a script defines `options.scenarios` (e.g., `ui-smoke.ts`), don't pass `--vus/--duration`; let the script control pacing.
- Artifacts & summary:
  - Screenshots on failure -> `projects/<proj>/k6/artifacts`
  - JSON summary export -> `projects/<proj>/k6/results/*.json`
- Prometheus remote-write:
  - In Compose, runners are prewired to `http://prometheus:9090/api/v1/write`.
  - For local headed runs, we point to host: `http://localhost:9090/api/v1/write`.

## 🩹 Troubleshooting

### "permission denied" on `./data/...`

We use named volumes for Prometheus/Grafana to avoid host permission issues. If you still have old bind mounts, switch to the provided Compose file or run:

```shell
make stack-wipe
```

### No metrics in Grafana

- Ensure k6 is pushing (we use `experimental-prometheus-rw`).
- Confirm the remote-write URL:
  - Containerized: `http://prometheus:9090/api/v1/write` (service DNS)
  - Local headed: `http://localhost:9090/api/v1/write`
- Check Grafana time range (e.g., "Last 15m").

### Linux: `host.docker.internal` not found

We don't use it in Compose; we use `prometheus` service name. For local headed runs, use `http://localhost:9090/api/v1/write`.

### "Failed to connect to the `bus...` `/run/dbus...`" when `HEADLESS=false` in Docker

That's expected: the stock k6 browser image is optimized for headless. To see a window, run locally (headed) with `make k6ui-local`.

### UI test exits instantly with 0s Web Vitals

Usually means the browser never navigated. Check `BASE_URL`, network access, or selectors.
