---
description: Backend module folder structure and conventions
paths:
  - "apps/core-server/src/modules/**/*.ts"
  - "apps/microservices/*/src/modules/**/*.ts"
---

# Backend Module Structure

## One module.ts per top-level module only

Submodules are folders for code organization, NOT NestJS modules. All controllers, services, and providers are registered in the parent module.ts.

```typescript
// WRONG — submodule has own module.ts
@Module({ imports: [forwardRef(() => AuthModule)] })
export class MfaVerificationModule {}

// CORRECT — parent module registers everything
@Module({
  controllers: [AuthController, MfaVerificationController, PasskeyAuthController],
  providers: [AuthService, MfaVerificationService, PasskeyAuthService, ...],
})
export class AuthModule {}
```

## Domain module independence

Domain modules (`modules/domain/`) must be fully self-contained. They register only their own providers and export only their own service + repository. **No domain module may import another domain module.**

```typescript
// WRONG — domain module imports a sibling domain module
@Module({
  imports: [StockAdjustmentsDomainModule, StockAdjustmentLotsDomainModule],
  providers: [StockAdjustmentLinesService, StockAdjustmentLinesRepository],
  exports: [StockAdjustmentLinesService, StockAdjustmentLinesRepository],
})
export class StockAdjustmentLinesDomainModule {}

// CORRECT — domain module is self-contained
@Module({
  providers: [StockAdjustmentLinesService, StockAdjustmentLinesRepository],
  exports: [StockAdjustmentLinesService, StockAdjustmentLinesRepository],
})
export class StockAdjustmentLinesDomainModule {}
```

### Pattern for cross-domain coordination

In a microservice, an action several workspaces share goes to `modules/actions/`, and every check
stays in the action itself — see `backend-api-shape.md`.

- **Domain service write methods** accept a pre-fetched context object (e.g., `adjustment: AdjustmentContext`) passed in from the app-layer — they never fetch cross-domain entities internally.
- **Domain service read methods** do NOT perform existence checks on parent entities — that is the app-layer's responsibility.
- **App-layer services** (e.g., `StockAdjustmentsLinesService`) import all needed domain modules and handle cross-domain orchestration: context fetching, ownership validation, and result composition.
- **The app-layer module** (e.g., `StockAdjustmentsModule`) imports all domain modules and wires everything together.

```typescript
// Domain service — write method takes pre-fetched context
async addLine(adjustment: AdjustmentContext, data: AddLineData): Promise<LineDto> {
  if (adjustment.status !== StockAdjustmentStatusValues.DRAFT) { ... }
  // no cross-domain repo calls here
}

// App-layer service — fetches context, validates, then calls domain
async addLine(adjustmentId: string, data: AddLineData) {
  const adjustment = await this.adjustmentsRepository.findByIdWithItem(adjustmentId);
  if (!adjustment) throw new NotFoundException('...');
  await this.validateLotOwnership(adjustmentId, data.stockAdjustmentLotId); // cross-domain check
  return this.linesService.addLine(adjustment, data);
}
```

## Dependency direction — the domain owns its boundary DTOs

The dependency arrow points **one way**: API layer → domain. The domain layer must **never**
import from an API layer (`modules/organization/`, `modules/site/`, `modules/le/`,
`modules/*-api/`, gateway, etc.).

A domain module **owns every type that crosses its own boundary** — both its **input**
(request) DTOs and its **output** (entity) DTOs. They live inside the domain:

```
modules/domain/<x>/
├── dto/
│   ├── request/     # input contract — what the domain service accepts
│   └── entity/      # output contract — static from(), returned by the domain service
├── services/
└── repositories/
```

- **Domain service** imports its own DTOs locally: `import { CreateXDto } from '../dto/request/create-x.dto'`.
- **API-layer controller** imports them **downward** from the domain: `import { CreateXDto } from '@domain/<x>/dto/request/create-x.dto'` (commerce-service) or `'../../../domain/<x>/dto/request/...'` (core-server). This is allowed — the arrow points down.
- The message-pattern / HTTP controller stays a thin passthrough; the ValidationPipe still validates the DTO regardless of which folder the class lives in.

```typescript
// WRONG — domain service reaches UP into the API layer for its input type
// file: modules/domain/inventory-items/services/inventory-items.service.ts
import type { CreateInventoryItemDto } from '@/modules/organization/inventory-items/root/dto/request/create-inventory-item.dto';

// CORRECT — the DTO lives in the domain; the service imports it locally
// file: modules/domain/inventory-items/dto/request/create-inventory-item.dto.ts   ← DTO lives here
// file: modules/domain/inventory-items/services/inventory-items.service.ts
import type { CreateInventoryItemDto } from '../dto/request/create-inventory-item.dto';

// CORRECT — the API-layer controller imports the SAME DTO downward
// file: modules/organization/inventory-items/root/inventory-items-root.controller.ts
import { CreateInventoryItemDto } from '@domain/inventory-items/dto/request/create-inventory-item.dto';
```

Reference implementation: core-server's `domain/<x>/dto/request/*-internal.dto.ts` — the domain
owns the input DTO and every API-layer controller imports it downward.

Consequence: an API-layer feature folder holds **only** response-shaping DTOs it introduces
itself (e.g. gateway `*ResponseDto`). If the domain service needs a type, that type belongs in
the domain, not the API layer.

## DTOs organized in subfolders

```
dto/
├── request/    # Incoming — class-validator + @ApiProperty
├── response/   # API return types — @ApiProperty
└── entity/     # Entity transforms — static from()
```

See `backend-dto.md` for full conventions.

## Always use folders, never flat files

```
// WRONG
tenant/
├── tenant.module.ts
├── tenant.controller.ts
├── tenant.service.ts
└── tenant.repository.ts

// CORRECT
tenant/
├── tenant.module.ts
├── controllers/
│   └── tenant.controller.ts
├── services/
│   └── tenant.service.ts
├── repositories/
│   └── tenant.repository.ts
├── dto/
└── docs/
```

## Simple modules — folders at root

When a module has no sub-paths needing their own service/repo:

```
user/
├── user.module.ts
├── controllers/
├── services/
├── repositories/
├── dto/
└── docs/
```

## Complex modules — root/ + submodule folders

When a module has sub-paths with their own services:

```
auth/
├── auth.module.ts              # Only file at module root
├── root/                       # /auth/* base routes
│   ├── controllers/
│   ├── services/
│   ├── repositories/
│   ├── dto/
│   └── docs/
├── oauth/                      # /auth/oauth/*
│   ├── controllers/
│   ├── services/
│   ├── providers/
│   ├── repositories/
│   ├── dto/
│   └── docs/
├── passkey/                    # /auth/passkey/*
│   ├── controllers/
│   ├── services/
│   ├── dto/
│   └── docs/
└── mfa-verification/           # /auth/mfa/*
    ├── controllers/
    ├── services/
    ├── dto/
    └── docs/
```

## When to create a submodule folder

A sub-path gets its own folder when it has its own service + repository (complex enough). Otherwise the controller stays in the parent's `controllers/` folder.

## Microservice API layer (commerce-service `organization/`, `site/`, …)

The commerce-service message-pattern layer follows the SAME complex-module split — `root/` +
one folder per sub-resource, each with its OWN controller, all registered in ONE module. It is
NOT unified like the gateway. Mirror `organization/inventory-items` (`root/`, `mrp/`, `suppliers/`,
`uom-conversions/`).

```
organization/uom/
├── uom.module.ts                    # ONE module (OrgUomModule) — registers BOTH controllers,
│                                    #   imports both domain modules
├── root/
│   ├── uom.controller.ts            # @MessagePattern { cmd: 'org.uom.*' }
│   └── dto/request/
└── dimensions/
    ├── uom-dimensions.controller.ts # @MessagePattern { cmd: 'org.uom.dimensions.*' }
    └── dto/request/
```

- Controllers use `@MessagePattern`, not HTTP routes; `cmd` namespaces nest to mirror the sub-path
  (`org.uom.*` → `org.uom.dimensions.*`).
- The API-layer controllers inject the `domain/` services (`@domain/uom`, `@domain/uom-dimensions`
  stay as separate self-contained domain modules).
- The **gateway** (core-server `commerce-gateway`) does the OPPOSITE — one unified controller +
  service + resolver per feature, flat, no `root/`. See `gateway-conventions.md`.

## Module.ts imports organized by submodule

```typescript
@Module({
  imports: [ServicesModule, forwardRef(() => UserModule)],
  controllers: [AuthController, AuthOAuthController, PasskeyAuthController, MfaVerificationController],
  providers: [
    // Root
    AuthService, SessionService, SessionRepository,
    // OAuth
    OAuthService, OAuthStateService, OAuthProviderRepository,
    // Passkey
    PasskeyAuthService,
    // MFA verification
    MfaVerificationService, MfaChallengeStore,
  ],
  exports: [AuthService, SessionService],
})
export class AuthModule {}
```

## Naming

| File type | Pattern | Example |
|-----------|---------|---------|
| Module | `<module>.module.ts` | `auth.module.ts` |
| Controller | `<path-segment>.controller.ts` | `auth.controller.ts` |
| Service | `<domain>.service.ts` | `session.service.ts` |
| Repository | `<entity>.repository.ts` | `session.repository.ts` |
| Request DTO | `<action>.dto.ts` | `login.dto.ts` |
| Response DTO | `<entity>-response.dto.ts` | `auth-response.dto.ts` |
| Docs | `<controller-name>.docs.ts` | `auth.docs.ts` |
