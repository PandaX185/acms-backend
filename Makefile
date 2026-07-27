.PHONY: help setup db-up db-down db-reset db-seed db-studio db-migrate dev build start stop clean lint test

DOCKER_COMPOSE = docker compose

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

# ─── Setup ───────────────────────────────────────────────

setup: ## First-time setup: install deps, start DB, push schema, seed
	npm install
	$(DOCKER_COMPOSE) up -d
	@echo "⏳ Waiting for PostgreSQL..."
	@sleep 3
	npm run db:push
	npm run db:seed
	@echo "✅ Backend ready — run 'make dev'"

# ─── Database ─────────────────────────────────────────────

db-up: ## Start PostgreSQL container
	$(DOCKER_COMPOSE) up -d

db-down: ## Stop PostgreSQL container
	$(DOCKER_COMPOSE) down

db-restart: ## Restart PostgreSQL container
	$(DOCKER_COMPOSE) restart

db-reset: ## Stop DB, remove volume, recreate (destructive!)
	$(DOCKER_COMPOSE) down -v
	$(DOCKER_COMPOSE) up -d
	@sleep 3
	npm run db:push
	npm run db:seed

db-push: ## Push schema changes to database
	npm run db:push

db-generate: ## Generate Drizzle migration files
	npm run db:generate

db-migrate: db-generate ## Generate migrations then apply
	npm run db:migrate

db-studio: ## Open Drizzle Studio (browser UI)
	npm run db:studio

db-seed: ## Seed database with sample data
	npm run db:seed

# ─── Development ──────────────────────────────────────────

dev: ## Start dev server (watch mode)
	npm run start:dev

build: ## Build for production
	npm run build

start: ## Start production server
	npm run start:prod

stop: ## Kill any running nest processes
	@pkill -f "nest start" 2>/dev/null || true

# ─── Code Quality ─────────────────────────────────────────

lint: ## Lint and auto-fix
	npm run lint

format: ## Format code with Prettier
	npm run format

test: ## Run unit tests
	npm run test

test-watch: ## Run tests in watch mode
	npm run test:watch

test-cov: ## Run tests with coverage
	npm run test:cov

# ─── Utilities ────────────────────────────────────────────

clean: ## Remove dist, node_modules, and reinstall
	rm -rf dist node_modules
	npm install

logs: ## Tail docker logs
	$(DOCKER_COMPOSE) logs -f

psql: ## Open psql shell
	$(DOCKER_COMPOSE) exec postgres psql -U acms -d acms
