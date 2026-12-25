---
description: Gateway controller/service conventions for core-server commerce-gateway (NATS forwarding layer)
paths:
  - "apps/core-server/src/modules/commerce-gateway/**/*.ts"
---

# Gateway Conventions

Gateway modules in core-server forward HTTP requests to microservices via NATS. They mirror cloud-server controller conventions.

## Folder structure — flat & unified per feature

A gateway feature folder is **flat and unified**: ONE controller + ONE service + resolver(s) per
feature, with sub-resources folded into the SAME files. This is the opposite of the microservice
API layer (which splits sub-resources into `root/` + submodule folders — see
`backend-module-structure.md`). Mirror `org-api/inventory-items` / `site-api/inventory-items`.

```
org-api/uom/
├── uom-gateway.controller.ts        # ONE @Controller('uom') — serves uom/* AND uom/dimensions/*
├── uom-gateway.resolver.ts          # ONE resolver — uom + dimension GraphQL (mobile)
├── services/
│   └── uom-gateway.service.ts       # ONE service — sub-resource methods NAMESPACED
│                                    #   (listDimensions, createDimension, findDimensionById, …)
├── dto/request/ · dto/response/     # shared — uom + dimension DTOs together
└── graphql/                         # shared
```

- **No `root/`, no per-sub-resource subfolders.** A sub-path (e.g. `uom/dimensions`) is just more
  routes on the parent controller (`@Get('dimensions')`, `@Patch('dimensions/:id')`, …) and more
  namespaced methods on the parent service. Fastify's radix router resolves `dimensions/count`
  vs `dimensions/:id` regardless of declaration order.
- **Resolver sits parallel to the controller** — at the feature-folder root, NEVER in a
  `resolvers/` subfolder. Multiple resolvers per feature are fine, but they all inject the one
  gateway service.
- **No per-feature `*.module.ts`.** A feature never gets its own module — not for a new workspace
  scope either (a `po-api/` or `so-api/` area is folders, not modules). Every controller,
  resolver and service registers into the **surface module** for its audience (below). See
  "Never add a feature module" for why.
- NATS `cmd` namespaces nest to match the microservice: `org.uom.*` (root) + `org.uom.dimensions.*`
  (sub-resource). The gateway `send(...)` cmd MUST match the microservice `@MessagePattern` exactly.
- The final segment is the **service method name**, verbatim. Single-row read by primary key is
  `.findById`, never `.get`. Paginated table read is `.table`. Others follow the method: `.create`,
  `.update`, `.delete`, `.bulkSetStatus`, `.setTaxClass`, `.clearFulfilment`.
- Renaming a `cmd` is a **breaking contract change across two processes**. Change both sides in the
  same commit and restart `core-server` and `commerce-service` together, or every call 404s in the
  gap. Before renaming, grep both repos for the old string — orphaned patterns on one side are
  silent until called.

## Surface modules — one module per API audience

The gateway is split by **who calls it**, not by feature. Each surface gets exactly one module, and
that module is what `GraphQLModule`'s `include` scopes a schema to.

| Module | File | Holds |
|---|---|---|
| `CommerceGatewayServicesModule` | `commerce-gateway-services.module.ts` | **every gateway service** — no controllers, no resolvers. Exported. |
| `CommerceGatewayModule` | `commerce-gateway.module.ts` | every controller + the session-facing resolvers. Imports Services. |
| `CommerceAppGatewayModule` | `commerce-app-gateway.module.ts` | the `@Require(AuthType.App)` resolvers. Imports Services. |

Services live in their **own** module because both surfaces need them and neither may import the
other. That is what keeps each surface's import closure resolver-free while still giving every
service exactly one instance.

**Where a new file registers** is decided by its audience:

- a **controller** → always `CommerceGatewayModule` (controllers are HTTP; they do not affect any schema)
- a **resolver** → the module matching its `@Require(AuthType.…)` — `App` resolvers go in
  `CommerceAppGatewayModule`, session resolvers in `CommerceGatewayModule`
- a **service** → always `CommerceGatewayServicesModule`, exported. Never provided in a surface module.

Rules that make this work:

- **Files stay in their feature folder.** `people.app.resolver.ts` lives in `org-api/people/`
  beside `people-gateway.controller.ts`. Only module *membership* differs — never file location.
- **A resolver is declared in EXACTLY ONE module.** Declaring it in two puts it in **both**
  schemas, silently: everything compiles and both endpoints serve it. This is the failure mode to
  watch for, and the reason a CI check asserts the two generated schemas share no operation.
- **A surface module's import closure must contain no other surface's resolvers.** `include` walks
  imports **transitively** (`BaseExplorerService.getModules`), so importing `CommerceGatewayModule`
  from `CommerceAppGatewayModule` would drag every internal resolver into the storefront schema.
  A surface module may therefore import `CommerceGatewayServicesModule` (resolver-free) and the
  domain modules, but **never the other surface module**.
- **Never re-provide a service to dodge an import.** Duplicating a provider gives two instances,
  which is invisible until someone puts state on it. Put it in `CommerceGatewayServicesModule` and
  import that.

## Registration order — by workspace scope

Inside each surface module, every list — `controllers`, `providers` (resolvers) and the `services` array of
`CommerceGatewayServicesModule` — is grouped by the **workspace scope folder** the file lives in, each group headed by
a comment, in this fixed order:

| # | Group comment | Folder |
|---|---|---|
| 1 | `// Organization (org-api/)` | `org-api/` |
| 2 | `// Legal entity (le-api/)` | `le-api/` |
| 3 | `// Sales organization (so-api/)` | `so-api/` |
| 4 | `// Purchasing organization (po-api/)` | `po-api/` |
| 5 | `// Site (site-api/)` | `site-api/` |
| 6 | `// Pickers for every workspace (select-api/)` | `select-api/` |
| 7 | `// Shared by every workspace (domain/)` | `domain/` |

- Within a group, entries sort by their **feature folder path** (`org-api/catalogs/…` before `org-api/uom/…`), so a
  feature's controllers sit together.
- A new file goes **into its group at its sorted place** — never appended at the end of the list.
- A group with no entries is left out; a new scope folder takes its row above.

```ts
controllers: [
  // Organization (org-api/)
  CatalogsGatewayController,
  UomGatewayController,
  // Legal entity (le-api/)
  LeInventoryItemsGatewayController,
  // Purchasing organization (po-api/)
  PoPurchasesGatewayController,
  // Site (site-api/)
  SiteInventoryItemsGatewayController,
  // Pickers for every workspace (select-api/)
  SelectApiController,
],
```

## Never add a feature module

The only `RouterModule` entry for commerce is `RouterModule.register([{ path: 'commerce-api', module:
CommerceGatewayModule }])` in `app.module.ts`. Its prefix applies **only to controllers declared in
`CommerceGatewayModule` itself** — not to controllers of modules it imports. So a feature module:

- serves its routes **without** `/commerce-api` (`/po/purchases` instead of `/commerce-api/po/purchases`), and the web
  app gets 404s — unless someone also adds it to `RouterModule` `children`, a second place to keep in step;
- provides its service outside `CommerceGatewayServicesModule`, so no other gateway file can use it, and it isn't in
  the one place a reviewer checks for providers;
- drifts from the GraphQL surface rule — a resolver in a feature module lands in whichever schema imports it.

This happened once: the purchasing-org endpoints were built as five feature modules under a `PoApiModule`, with a
`children` list on the router to put `/commerce-api` back. They were folded into the surface modules on 2026-12-24.
**There is no `children` list and there must not be one** — if a route is missing `/commerce-api`, its controller is
registered in the wrong place.

## Controller — thin HTTP layer with logs

Every endpoint must log `METHOD /commerce-api/<path>` before calling the service:

```typescript
@Get('base')
findBaseUnits(@Query() query: UomBaseQueryDto): Promise<UomResponseDto[]> {
  this.logger.log('GET /commerce-api/uom/base');
  return this.uomGatewayService.findBaseUnits(query.search);
}

@Delete(':id')
delete(@Param('id') id: string): Promise<SuccessResponseDto> {
  this.logger.log(`DELETE /commerce-api/uom/${id}`);
  return this.uomGatewayService.delete(id);
}
```

## Saved state keys — scope-prefixed

The `tableStateService.getTableState(userId, key)` key (and the frontend `useDataTable({ slug })` that must match it
EXACTLY) is `commerce-<scope>-<feature>`, where `<scope>` is the gateway sub-app: `org-api`→`org`,
`le-api`→`le`, `so-api`→`so`, `po-api`→`po`, `site-api`→`site`.

```typescript
// org-api/tax-classes  →  scope 'org'
getTableState(userId, 'commerce-org-tax-classes');
// le-api/suppliers     →  scope 'le'
getTableState(userId, 'commerce-le-suppliers');
// site-api/inventory-items lots (dynamic) → insert scope right after `commerce-`
getTableState(userId, `commerce-site-inventory-item-${inventoryItemId}-lots`);
```

The backend key and the frontend `slug` are the SAME string — renaming one WITHOUT the other resets/loses
that user's saved table view. Change both together.

A view that is not a table (a graph, a summary) keeps its context bar in **context state** instead — same key rule,
read with `contextStateService.getContextState(userId, slug)` (`@vritti/api-sdk/context-state`), which returns the
`FilterCondition[]` the frontend's `useContextState({ slug })` saved (and loads itself through `GET /context-states`).
The view's response carries only the data it renders. A saved value can outlive what it points at (a deleted unit, a
removed supplier): the view ignores a value it can't apply and answers as though it were unset — never an error, and
never a server-side rewrite of the saved state. The frontend filter drops the stale value itself (see
`frontend-conventions.md` → context bars).

## DataTable context — from table state, never a query param

A table's context-bar value (country, site, sites, …) lives in the saved table state's `filters.context`, exactly like
a filter in `filters.panel`. The gateway forwards the stored state unchanged; the domain's `FIELD_MAP` turns it into a
`WHERE` via `FilterProcessor.buildWhere(state.filters, FIELD_MAP)`. No query DTO for it, no stripping or rewriting of
saved filters in the gateway.

Scope the server owns (the workspace LE, the record in the route) is NOT a filter: pass it as an explicit argument and
AND an `eq()` in the domain — never append a `FilterCondition` to `state.filters` (see `backend-service.md`).

## Query parameters — always use a DTO class

Never use inline `@Query('field')`. Create a proper DTO with validation + Swagger decorators:

```typescript
// WRONG
@Get('base')
findBaseUnits(@Query('search') search?: string) { ... }

// CORRECT
@Get('base')
findBaseUnits(@Query() query: UomBaseQueryDto) { ... }

// dto/request/uom-base-query.dto.ts
export class UomBaseQueryDto {
  @ApiPropertyOptional({ description: 'Search by name or symbol' })
  @IsOptional()
  @IsString()
  search?: string;
}
```

## Service — NATS forwarding with pattern logs

Services log the NATS pattern and key params:

```typescript
async findBaseUnits(search?: string): Promise<UomResponseDto[]> {
  this.logger.log('uom.base');
  return this.nats.send('commerce', 'uom.base', { search });
}

async create(dto: CreateUomDto): Promise<CreateResponseDto<CreatedUomResponseDto>> {
  this.logger.log(`uom.create — name: ${dto.name}, symbol: ${dto.symbol}`);
  return this.nats.send('commerce', 'uom.create', dto);
}
```

## Response types

| Method | Return Type |
|--------|------------|
| `create()` | `CreateResponseDto<Created<Entity>ResponseDto>` — the new row's `id` + identifiers only (`backend-service.md` → "Create responses carry basic details only") |
| `update()` | `SuccessResponseDto` |
| `delete()` | `SuccessResponseDto` |
| `findById()` | `EntityResponseDto` |
| `list()` / `findBaseUnits()` | `EntityResponseDto[]` |
| `findForTable()` | `EntityTableResponseDto` (extends `TableResponseDto<T>`) |
| `select()` | `SelectQueryResult` |

## Success messages — include entity name

```typescript
// WRONG
return { success: true, message: 'Unit of measure created successfully.' };

// CORRECT
return { success: true, message: `Unit "${entity.name}" (${entity.symbol}) created successfully.` };
```

## Response DTOs

Every gateway module has `dto/response/` with:
- `{entity}-response.dto.ts` — entity shape with `@ApiProperty` decorators
- `{entity}-table-response.dto.ts` — (only if DataTable is used) extends `TableResponseDto<T>`

## Request DTOs

Mirror the commerce-service request DTOs with Swagger decorators added:
- `dto/request/create-{entity}.dto.ts`
- `dto/request/update-{entity}.dto.ts`
- `dto/request/{entity}-{action}-query.dto.ts` — for query params

## Detail-page counts — one `GET :id/counts` per entity

A detail page's listing tabs show how many rows each holds (`frontend-conventions.md` → "Tab counts"). They come from
one endpoint per entity, in every scope that renders the page — reference: tax groups
(`org-api/tax-groups`, `modules/organization/tax-groups`, `modules/domain/tax-groups`).

1. **Repository**: `findCountsOrThrow(id)` — `findById(id, { select: this.counts() })` with a private `counts()` of
   `this.db.$count(table, condition)` per tab, throwing `NotFoundException('<Entity> not found.')`. ONE query. Each
   condition is the same base condition the tab's table query uses (parent FK, scope/RLS narrowing, the same
   "contactable only" / "active" filters), with no user filters. A repository may `$count` other domains' schema
   tables; a count that needs another domain's service is orchestrated in the API-layer service.
2. **Domain**: `<Entity>CountsDto` (`static from(row)`) in `dto/entity/`, service `findCounts(id)`.
3. **commerce-service handler**: `@MessagePattern({ cmd: '<scope>.<entities>.findCounts' })`, placed after the table
   handlers and before delete (`method-order.md`).
4. **Gateway**: `@Get(':id/counts')` gated on the entity's **view** permission (the same as `GET :id`), `ParseUUIDPipe`
   like its neighbours, an `ApiFind<Entity>Counts` docs decorator and `<entity>-counts-response.dto.ts` with an
   `@ApiProperty` per count. The service method mirrors the controller order.
5. Keep any count fields the record DTO already carries (`rateCount`, `canDelete` inputs) — other screens read them;
   the counts endpoint does not replace them.

## canDelete pattern

When an entity has FK references that prevent deletion:
1. Repository: `hasReferences(id)` method checking all FK tables
2. Entity DTO: `canDelete: boolean` field
3. Service list methods: set `canDelete` per entity
4. Service delete: check references before attempting delete, throw `ConflictException` if in use
5. Frontend: disable delete button/DangerZone when `canDelete` is false
