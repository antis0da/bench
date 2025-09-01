DOCKER_COMPOSE ?= docker compose
DOCKER_IMAGE   ?= grafana/k6:latest-with-browser
PROM_RW_URL    ?= http://localhost:9090/api/v1/write

PROJECT    ?= sample
SCRIPT     ?= smoke.ts
UI_SCRIPT  ?= ui-smoke.ts
BASE_URL   ?= https://httpbin.org
HEADLESS   ?= true
EXTRA      ?=

# Pass-through env knobs used INSIDE your TS scripts (tweak without overriding scenarios)
K6_ENV_FLAGS = \
  $(if $(BASE_URL), --env BASE_URL=$(BASE_URL)) \
  $(if $(STAGE_MINS), --env STAGE_MINS=$(STAGE_MINS)) \
  $(if $(RATE_BASE), --env RATE_BASE=$(RATE_BASE)) \
  $(if $(VUS_BASE), --env VUS_BASE=$(VUS_BASE)) \
  $(if $(MAX_VUS_BASE), --env MAX_VUS_BASE=$(MAX_VUS_BASE)) \
  $(if $(RATE_SPIKE_START), --env RATE_SPIKE_START=$(RATE_SPIKE_START)) \
  $(if $(RATE_SPIKE_MID), --env RATE_SPIKE_MID=$(RATE_SPIKE_MID)) \
  $(if $(RATE_SPIKE_PEAK), --env RATE_SPIKE_PEAK=$(RATE_SPIKE_PEAK)) \
  $(if $(RATE_SPIKE_END), --env RATE_SPIKE_END=$(RATE_SPIKE_END)) \
  $(if $(VUS_SPIKE), --env VUS_SPIKE=$(VUS_SPIKE)) \
  $(if $(MAX_VUS_SPIKE), --env MAX_VUS_SPIKE=$(MAX_VUS_SPIKE)) \
  $(if $(RATE_ERR), --env RATE_ERR=$(RATE_ERR)) \
  $(if $(VUS_ERR), --env VUS_ERR=$(VUS_ERR)) \
  $(if $(MAX_VUS_ERR), --env MAX_VUS_ERR=$(MAX_VUS_ERR)) \
  $(if $(UI_BASE_VUS), --env UI_BASE_VUS=$(UI_BASE_VUS)) \
  $(if $(UI_SPIKE_VUS), --env UI_SPIKE_VUS=$(UI_SPIKE_VUS))

stack-up:
	$(DOCKER_COMPOSE) up -d prometheus grafana
	@echo 'Grafana:    http://localhost:3000  (admin/admin)'
	@echo 'Prometheus: http://localhost:9090'

stack-down:
	$(DOCKER_COMPOSE) down

stack-wipe:
	$(DOCKER_COMPOSE) down -v

k6api:
	@echo '→ Running API script: projects/$(PROJECT)/k6/scripts/$(SCRIPT)'
	$(DOCKER_COMPOSE) run --rm k6-api run \
	  /projects/$(PROJECT)/k6/scripts/$(SCRIPT) \
	  --summary-export /projects/$(PROJECT)/k6/results/summary.json \
	  $(K6_ENV_FLAGS) \
	  $(EXTRA)

k6ui:
	@echo '→ Running UI script: projects/$(PROJECT)/k6/scripts/$(UI_SCRIPT)'
	$(DOCKER_COMPOSE) run --rm k6-browser run \
	  /projects/$(PROJECT)/k6/scripts/$(UI_SCRIPT) \
	  --summary-export /projects/$(PROJECT)/k6/results/ui-summary.json \
	  --env ARTIFACTS_DIR=/projects/$(PROJECT)/k6/artifacts \
	  --env K6_BROWSER_HEADLESS=$(HEADLESS) \
	  $(K6_ENV_FLAGS) \
	  $(EXTRA)

# Local runs (talk to localhost Prometheus). Still honor your authored scenarios.
k6api-local:
	K6_OUT=experimental-prometheus-rw \
	K6_PROMETHEUS_RW_SERVER_URL=$(PROM_RW_URL) \
	K6_PROMETHEUS_RW_TREND_AS_NATIVE_HISTOGRAM=true \
	K6_PROMETHEUS_RW_STALE_MARKERS=true \
	K6_PROMETHEUS_RW_PUSH_INTERVAL=1s \
	k6 run projects/$(PROJECT)/k6/scripts/$(SCRIPT) \
	  $(K6_ENV_FLAGS) \
	  $(EXTRA)

k6ui-local:
	K6_BROWSER_HEADLESS=false \
	K6_OUT=experimental-prometheus-rw \
	K6_PROMETHEUS_RW_SERVER_URL=$(PROM_RW_URL) \
	K6_PROMETHEUS_RW_TREND_AS_NATIVE_HISTOGRAM=true \
	K6_PROMETHEUS_RW_STALE_MARKERS=true \
	K6_PROMETHEUS_RW_PUSH_INTERVAL=1s \
	k6 run projects/$(PROJECT)/k6/scripts/$(UI_SCRIPT) \
	  --summary-export projects/$(PROJECT)/k6/results/ui-summary.json \
	  $(K6_ENV_FLAGS) \
	  $(EXTRA)

new-project:
	@[ "${NAME}" ] || (echo "Usage: make new-project NAME=myproj" && exit 2)
	mkdir -p projects/${NAME}/k6/scripts projects/${NAME}/k6/results projects/${NAME}/k6/artifacts
	cp projects/sample/k6/scripts/smoke.ts projects/${NAME}/k6/scripts/
	cp projects/sample/k6/scripts/ui-smoke.ts projects/${NAME}/k6/scripts/
	@echo "✔ Project scaffolded at projects/${NAME}"

k6api-direct:
	docker run --rm -i \
	  --shm-size 1g \
	  -e K6_OUT=experimental-prometheus-rw \
	  -e K6_PROMETHEUS_RW_SERVER_URL=$(PROM_RW_URL) \
	  -e K6_PROMETHEUS_RW_TREND_AS_NATIVE_HISTOGRAM=true \
	  -e K6_PROMETHEUS_RW_STALE_MARKERS=true \
	  -e K6_PROMETHEUS_RW_PUSH_INTERVAL=1s \
	  -e BASE_URL=$(BASE_URL) \
	  -v "$$PWD/projects:/projects" \
	  $(DOCKER_IMAGE) run \
	  /projects/$(PROJECT)/k6/scripts/$(SCRIPT) \
	  $(K6_ENV_FLAGS) \
	  $(EXTRA)

k6ui-direct:
	docker run --rm -i \
	  --shm-size 1g \
	  -e K6_OUT=experimental-prometheus-rw \
	  -e K6_PROMETHEUS_RW_SERVER_URL=$(PROM_RW_URL) \
	  -e K6_PROMETHEUS_RW_TREND_AS_NATIVE_HISTOGRAM=true \
	  -e K6_PROMETHEUS_RW_STALE_MARKERS=true \
	  -e K6_PROMETHEUS_RW_PUSH_INTERVAL=1s \
	  -e K6_BROWSER_HEADLESS=$(HEADLESS) \
	  -e BASE_URL=$(BASE_URL) \
	  -e ARTIFACTS_DIR=/projects/$(PROJECT)/k6/artifacts \
	  -v "$$PWD/projects:/projects" \
	  $(DOCKER_IMAGE) run \
	  --summary-export /projects/$(PROJECT)/k6/results/ui-summary.json \
	  /projects/$(PROJECT)/k6/scripts/$(UI_SCRIPT) \
	  $(K6_ENV_FLAGS) \
	  $(EXTRA)


.PHONY: stack-up stack-down stack-wipe \
        k6api k6ui k6api-local k6ui-local \
        new-project k6api-direct k6ui-direct
