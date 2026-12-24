# vritti-platforms-server

Standalone NestJS API for the Vritti Platforms product.

## Stack

- **NestJS 11** + Fastify
- **Drizzle ORM** (PostgreSQL)
- **@vritti/api-sdk** — shared server SDK (linked via pnpm)
- **Biome** — linter/formatter
- **Jest + SWC** — testing
- **Swagger** — API documentation

## Commands

```bash
pnpm dev:dev1         # Watch mode on dev1-local (starts Redis + NATS from local-db-compose.yml)
pnpm dev:apw1         # Watch mode on apw1-local (production data)
pnpm build            # Build for production
pnpm prod             # Run production build
pnpm lint             # Biome lint
pnpm check            # Biome check --write
pnpm test             # Run unit tests
pnpm test:watch       # Run tests in watch mode
pnpm test:cov         # Run tests with coverage
pnpm test:e2e         # Run e2e tests
pnpm db:tunnel:dev1 <port>  # Tunnel a dev1 DbLab clone (6000–6009) to localhost:6000
pnpm db:tunnel:apw1   # Tunnel apw1's database to localhost:5433
pnpm db:tunnel:stop   # Stop DB tunnels
pnpm db:generate      # Generate Drizzle migrations (reads dev1-local; no DB connection)
pnpm db:migrate:dev1  # Run migrations on dev1-local (db:migrate:apw1 for apw1)
pnpm db:grant:dev1    # Re-apply the runtime role's grants (db:grant:prod for apw1)
pnpm db:studio:dev1   # Open Drizzle Studio on dev1-local (db:studio:apw1 for apw1)
```

There is no local database: every `:dev1` command needs `pnpm db:tunnel:dev1 <port>` running, every `:apw1`
one `pnpm db:tunnel:apw1`.

## Structure

```
src/
├── app.module.ts       # Root module
├── main.ts             # Bootstrap
├── common/             # Shared guards, decorators, interceptors
├── config/             # Configuration modules
├── db/                 # Drizzle schema and migrations
├── modules/            # Feature modules (controller → service → repository)
├── services/           # Global services
└── utils/              # Utility functions
```

## External Dependencies

`@vritti/api-sdk` is linked externally (lives at `../api-sdk`). It provides base repositories, DTOs, filters, exceptions, and shared utilities.

## Conventions

See `.claude/rules/` for detailed pattern documentation:
- `backend-controller.md` — Controller thin layer rules
- `backend-service.md` — Service business logic rules
- `backend-repository.md` — Repository data access rules
- `backend-repository-queries.md` — this.model vs this.db query patterns
- `backend-dto.md` — DTO organization (request/response/entity)
- `backend-module-structure.md` — Module file/folder structure
- `swagger-docs.md` — API controller Swagger docs pattern
- `error-handling.md` — RFC 9457 exception patterns
- `comment-style.md` — Comment style rules
- `export-conventions.md` — Export patterns
