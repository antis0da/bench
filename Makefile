DOCKER_COMPOSE ?= docker compose
DOCKER_IMAGE   ?= grafana/k6:latest-with-browser
PROM_RW_URL    ?= http://localhost:9090/api/v1/write

PROJECT   ?= sample
SCRIPT    ?= smoke.ts
UI_SCRIPT ?= ui-smoke.ts
VUS       ?= 10
DURATION  ?= 30s
BASE_URL  ?= https://httpbin.org
HEADLESS  ?= true
EXTRA     ?=

stack-up:
	$(DOCKER_COMPOSE) up -d prometheus grafana
	@echo 'Grafana:   http://localhost:3000  (admin/admin)'
	@echo 'Prometheus:http://localhost:9090'

stack-down:
	$(DOCKER_COMPOSE) down

stack-wipe:
	$(DOCKER_COMPOSE) down -v

k6api:
	$(DOCKER_COMPOSE) run --rm k6-api run \
	  --vus $(VUS) --duration $(DURATION) \
	  /projects/$(PROJECT)/k6/scripts/$(SCRIPT) \
	  --env BASE_URL=$(BASE_URL) \
	  $(EXTRA)

k6ui:
	$(DOCKER_COMPOSE) run --rm k6-browser run \
	  /projects/$(PROJECT)/k6/scripts/$(UI_SCRIPT) \
	  --summary-export /projects/$(PROJECT)/k6/results/ui-smoke.json \
	  --env BASE_URL=$(BASE_URL) \
	  --env ARTIFACTS_DIR=/projects/$(PROJECT)/k6/artifacts \
	  --env K6_BROWSER_HEADLESS=$(HEADLESS) \
	  $(EXTRA)

k6api-local:
	K6_OUT=experimental-prometheus-rw \
	K6_PROMETHEUS_RW_SERVER_URL=$(PROM_RW_URL) \
	k6 run projects/$(PROJECT)/k6/scripts/$(SCRIPT) \
	  --vus $(VUS) --duration $(DURATION) \
	  --env BASE_URL=$(BASE_URL) \
	  $(EXTRA)

k6ui-local:
	K6_BROWSER_HEADLESS=false \
	K6_OUT=experimental-prometheus-rw \
	K6_PROMETHEUS_RW_SERVER_URL=$(PROM_RW_URL) \
	k6 run projects/$(PROJECT)/k6/scripts/$(UI_SCRIPT) \
	  --summary-export projects/$(PROJECT)/k6/results/ui-smoke.json \
	  --env BASE_URL=$(BASE_URL) \
	  --env ARTIFACTS_DIR=projects/$(PROJECT)/k6/artifacts \
	  $(EXTRA)

k6api-smoke:
	$(MAKE) k6api VUS=5 DURATION=15s EXTRA='--tag env=local --tag profile=smoke'

k6api-load:
	$(MAKE) k6api VUS=50 DURATION=2m EXTRA='--tag env=local --tag profile=load'

k6ui-smoke:
	$(MAKE) k6ui HEADLESS=true BASE_URL=https://test.k6.io EXTRA='--tag env=local --tag kind=browser --tag profile=smoke'

new-project:
	@[ "${NAME}" ] || (echo "Usage: make new-project NAME=myproj" && exit 2)
	mkdir -p projects/${NAME}/k6/scripts projects/${NAME}/k6/results projects/${NAME}/k6/artifacts
	cp projects/sample/k6/scripts/smoke.js projects/${NAME}/k6/scripts/
	cp projects/sample/k6/scripts/ui-smoke.js projects/${NAME}/k6/scripts/
	@echo "✔ Project scaffolded at projects/${NAME}"

k6api-direct:
	docker run --rm -i \
	  --shm-size 1g \
	  -e K6_OUT=experimental-prometheus-rw \
	  -e K6_PROMETHEUS_RW_SERVER_URL=$(PROM_RW_URL) \
	  -e BASE_URL=$(BASE_URL) \
	  -v "$$PWD/projects:/projects" \
	  $(DOCKER_IMAGE) run \
	  --vus $(VUS) --duration $(DURATION) \
	  /projects/$(PROJECT)/k6/scripts/$(SCRIPT) \
	  $(EXTRA)

k6ui-direct:
	docker run --rm -i \
	  --shm-size 1g \
	  -e K6_OUT=experimental-prometheus-rw \
	  -e K6_PROMETHEUS_RW_SERVER_URL=$(PROM_RW_URL) \
	  -e K6_BROWSER_HEADLESS=true \
	  -e BASE_URL=$(BASE_URL) \
	  -e ARTIFACTS_DIR=/projects/$(PROJECT)/k6/artifacts \
	  -v "$$PWD/projects:/projects" \
	  $(DOCKER_IMAGE) run \
	  --summary-export /projects/$(PROJECT)/k6/results/ui-smoke.json \
	  /projects/$(PROJECT)/k6/scripts/ui-smoke.js \
	  $(EXTRA)

.PHONY: stack-up stack-down stack-wipe \
        k6api k6ui k6api-local k6ui-local \
        k6api-smoke k6api-load k6ui-smoke \
        new-project k6api-direct k6ui-direct
