---
description: Drizzle schema + RLS policy conventions for commerce-service tables
paths:
  - "apps/microservices/commerce-service/src/db/schema/**/*.ts"
  - "libs/workspace-scope/src/**/*.ts"
---

# Commerce Schema Files

Every table lives in its own file under `src/db/schema/`, is registered in `index.ts`, and is built
with `commerceSchema.table(...)`. The shared scope/RLS helpers live in the `@vritti/workspace-scope` lib
(`libs/workspace-scope`, also used by payments-service and logistics-service) — the single source of truth for
tenancy and workspace rules. Nothing in it should be re-implemented inline. Import from `@vritti/workspace-scope`;
each service's schema barrel re-exports it, so `@/db/schema` works too.

Services consume the lib's built `dist/`: rebuild it after an edit (`pnpm --filter @vritti/workspace-scope build`).
`pnpm dev`, `dev:dev` and `dev:apw1` build it through `build:libs`, and each service's Dockerfile builds it first.

| File in `libs/workspace-scope/src/` | Holds |
|---|---|
| `settings.ts` | the request's workspace as SQL (`app.*` settings) and `currentSiteId()`-style values |
| `workspace-condition.ts` | `byWorkspace` and the `forSite` / `forSiteSets` / … branches; the per-role read policies |
| `building-blocks.ts` | column names, `anyOf`, `orFalse`, small reusable conditions |
| `read-conditions.ts` | which rows each workspace sees |
| `write-conditions.ts` | which rows each workspace may change, and the same as can-write columns |
| `columns.ts` | `organizationIdColumn()` and the other owner columns |
| `policies.ts` | `orgIsolationPolicy()` and the policy sets table files spread |
| `owner-scope.ts` | `scopeFromOwnerPolicies` for tables scoped through an owner ancestor |

## How the policies decide (the model `@vritti/workspace-scope` implements)

### A request runs in one workspace

Every request runs in exactly one workspace: the **organization**, a **legal entity (LE)**, a **site**, a **site group**
or a **purchasing organization**. core-server sends it in the NATS headers; commerce's `applyRlsContext` copies it into
transaction settings and switches to the workspace's database role:

| Setting | Holds |
|---|---|
| `app.org_id` | the organization (every request) |
| `app.site_id` / `app.le_id` | the site, and its LE (a site request carries both) / the LE |
| `app.site_group_id` / `app.purchasing_org_id` | the site group / the purchasing org |
| `app.site_ids` | the sites of a site group or purchasing org workspace |
| `app.purchasing_org_ids` | the purchasing orgs serving a site or LE workspace |
| `app.purchasing_group_ids` | the buyer groups the caller is limited to in a purchasing org (unset = all) |
| role `vritti_ws_<workspace>` | `site`, `purchasing_org`, `site_group`, `le` or `org` — `workspaceRoleOf` in `@vritti/platform/tenancy` |

### Who owns a row

A row's owner is its `(legal_entity_id, site_id)` pair: both empty = the organization's, LE set and site empty = the LE's,
both set = the site's. A purchasing-org row carries `purchasing_organization_id` instead. Reading is wider than writing:
a site reads its LE's and its organization's rows but never changes them.

### Five policies on every table

Postgres allows a row when **one permissive policy passes and every restrictive policy passes**:

| Policy | Kind | Decides |
|---|---|---|
| `org_isolation` | permissive, all commands | the row is the organization's — the only policy that lets anything through |
| `reach_read` | restrictive, SELECT | which of those rows this workspace sees |
| `owner_insert` | restrictive, INSERT (WITH CHECK) | a new row lands where this workspace may write |
| `owner_update` | restrictive, UPDATE | only rows it may write, and they cannot move out |
| `owner_delete` | restrictive, DELETE (USING — a delete has no new row to check) | only rows it may write |

### Conditions, branches and the per-role read policies

A **condition** is the SQL boolean a policy checks on each row. Most depend on the workspace, so the lib writes
them as one **branch** per workspace — `forSite(…)`, `forSiteSets(…)` (a site group and a purchasing org alike),
`forPurchasingOrg(…)`, `forSiteGroup(…)`, `forLegalEntity(…)`, `forOrg(…)` — and `byWorkspace` renders them as one
`CASE` on the settings. Postgres cannot use an index through a `CASE`, so every read condition also gets **one
restrictive SELECT policy per workspace role** holding just that role's branch (`reach_read_site`, `reach_read_po_sg`,
`reach_read_le`, …). A request reads through both: the `CASE` and its role's plain comparison, which an index serves.
The branch passes exactly the rows the `CASE` passes for that workspace, so what each workspace reads is unchanged.
Roles sharing a branch share a policy; a branch that passes every row (`true`) gets none.

The roles cannot log in. The app login switches into them (`SET`) without taking on their policies or privileges
(`INHERIT FALSE`), so a connection that never switches still reads through the `CASE` policies alone. commerce's
`src/db/migrate.ts` passes `@vritti/platform/tenancy`'s `ensureWorkspaceRoles` / `grantWorkspaceRoles` as
`runMigrationsAndGrants`' `beforeMigrate` / `afterMigrate` hooks, which create them on deploy; commerce's `db:migrate*` scripts run `tools/prepare-workspace-roles.mjs`
before `drizzle-kit migrate`. Code that moves a transaction into another workspace mid-way (`CheckoutsService.enterStore`)
switches the role along with the settings.

### What each policy set lets a workspace do

| Policy set | Reads | Writes |
|---|---|---|
| `workspaceScopePolicies(name)` | its own rows and those of every workspace above it | exactly its own rows |
| `workspaceHierarchyPolicies()` | its own, those above, and those below (an LE its sites'); sibling sites never | exactly its own rows |
| `legalEntityOwnedPolicies()` | an LE and its sites the LE's rows; site groups, purchasing orgs and the org every LE's | the LE |
| `purchasingOrgOwnedPolicies()` | the purchasing org its own; a site or LE those of the purchasing orgs serving it; site groups and the org all | the purchasing org |
| `legalEntityDocumentPolicies()` | a site its own; a site group or purchasing org its sites'; an LE its sites'; the org all | a site its own; the LE all its rows |
| `siteDocumentPolicies()` | as `legalEntityDocumentPolicies` | a site its own rows; an LE its sites' |
| `scopeFromOwnerPolicies({…})` | whatever its parent reads | only under an owner this workspace may write |

Options:

- `workspaceHierarchyPolicies({ sharedThrough })` — a site also sees an LE row a link table points at for it (a quotation
  posted to the site). The link table must be a site document whose policies do not read this table back.
- `workspaceHierarchyPolicies({ legalEntityWritesSites })` — the LE also writes its sites' rows.
- `legalEntityOwnedPolicies({ orgWrites })` / `purchasingOrgOwnedPolicies({ orgWrites })` — the organization also adds and
  updates rows for an LE / purchasing org it names; deleting stays with the owner.
- `purchasingOrgOwnedPolicies({ orgWritesOnly })` — the organization's rules for a purchasing org
  (`purchasing_org_supplier_settings`): only the organization writes them, the purchasing org reads its own row. A table
  those rules guard checks them in its own restrictive policy through a helper in the rules' schema file (e.g.
  `requestMayAddSupplierItems()` on `supplier_items` inserts).
- `purchasingOrgOwnedPolicies({ siteRows })` — a row may override the purchasing org's row for one site: a site reads only
  its own overrides, the purchasing org writes them only for its sites.
- `purchasingOrgOwnedPolicies({ siteRows, siteWrites })` — a site also writes its own override rows (`site_id` = the
  site) of a purchasing org serving it (site-level purchasing data); the purchasing org still writes every row.
- `purchasingOrgOwnedPolicies({ purchasingGroups })` — the row carries a buyer group: everyone reads every group's, the
  purchasing org writes only the caller's groups.
- `purchasingOrgOwnedPolicies({ servedUpdates })` — a site or LE the purchasing org serves also updates its rows (a
  receipt completing a purchase), never inserts or deletes them.
- `siteDocumentPolicies({ legalEntityRows })` — a row may leave `site_id` empty to stand for the whole LE: the LE writes
  it, and every workspace reading the LE's rows reads it.
- `siteDocumentPolicies({ readByOwnerSite: column })` — a site also reads (never writes) rows whose `column` names it.
- `siteDocumentPolicies({ readByOwnerLegalEntity: column })` — an LE workspace also reads (never writes) rows whose
  `column` names it (a transfer it supplies, a sales invoice billed to it); its sites' reach stays their own.
- `siteDocumentPolicies({ purchasingOrgReadsBy: column })` — a purchasing org also reads (never writes) rows whose
  `column` names one of its sites (a transfer's issues, read by the receiving site's purchasing org). Only the
  purchasing-org branch widens, so its role policy splits from the site group's (`reach_read_po` / `reach_read_sg`).
- `siteDocumentPolicies({ legalEntityWritesOnly })` — only the LE writes; each site only reads its own.
- `siteDocumentPolicies({ purchasingOrgWrites, purchasingGroups })` — the purchasing org also writes the documents of its
  sites raised in it (POs), only in the caller's groups when grouped.
- `siteDocumentPolicies({ purchasingOrgWritesOnly })` — only the purchasing org writes, for its sites.
- `siteDocumentPolicies({ purchasingOrgUpdates })` — a purchasing org also updates its sites' rows (an item's group).
- `scopeFromOwnerPolicies` — `ownerIs` names the owner's policy set when it is not the plain pair; `through` lists the
  tables between the child and the owner; `siteInsertsThrough` lets a site insert under an owner an active link row at
  the site points at; `purchasingGroups` / `parentPurchasingGroups` limit purchasing-org writes to the caller's groups by
  the child's / the direct parent's `purchasing_group_id`.

## 1. Scope columns come from the column functions

```typescript
import { organizationIdColumn, siteDocumentColumns } from '@vritti/workspace-scope';

organizationId: organizationIdColumn(),   // every table: notNull + defaults from app.org_id
...siteDocumentColumns(),                 // a site document: legal_entity_id + site_id, both notNull
```

| Function | Gives |
|---|---|
| `organizationIdColumn()` | `organization_id`, notNull, default `app.org_id` |
| `legalEntityIdColumn()` / `siteIdColumn()` | one owner column, defaulted from `LE_GUC` / `SITE_GUC`; chain `.notNull()` when it is always set |
| `workspaceScopeColumns()` | both owner columns, nullable (org / LE / site rows) |
| `siteDocumentColumns()` | both owner columns, notNull |

`organizationId: organizationIdColumn()` is always its own line, on every table, never folded into a grouped
function — one explicit line per table is what a reviewer checks for.

They are functions so every table gets its own column builder. Never redeclare
`uuid('organization_id' | 'legal_entity_id' | 'site_id')` with a GUC default by hand — the default expression is part
of the tenancy contract.

**A request default only where the request's workspace owns the row.** Keep a plain `uuid('site_id')` /
`uuid('legal_entity_id')` with no default when an empty value means something (e.g. `supplier_item_prices.site_id`
empty = the LE's price) or the owner is not the requester (checkout lines, payment allocations) — a default would
silently stamp the request's workspace on a row the caller left empty on purpose.

## 2. Pick the policy helper from where the table's scope lives

| The table… | Columns | Policies |
|---|---|---|
| owns its workspace scope, and parent workspaces should see child rows | `...workspaceScopeColumns()` | `...workspaceHierarchyPolicies()` |
| owns its workspace scope, reach is upward only | `...workspaceScopeColumns()` | `...workspaceScopePolicies('<name>')` |
| is owned by a legal entity and never by a site (`legal_entity_id` NOT NULL, no `site_id`) | `legalEntityId: legalEntityIdColumn().notNull()` | `...legalEntityOwnedPolicies()` |
| is a site document (`legal_entity_id` and `site_id` both always set) | `...siteDocumentColumns()` | `...siteDocumentPolicies()` |
| is owned by a purchasing organization (`purchasing_organization_id` NOT NULL; prices, quotations, purchases) | `purchasingOrganizationId: purchasingOrganizationIdColumn().notNull()` | `...purchasingOrgOwnedPolicies()` — `siteRows` when a row may name a site it overrides for, `purchasingGroups` when the row carries a buyer group, `servedUpdates` when the sites it serves update it |
| is a site document a purchasing org also writes for its sites (POs, site overrides, source list) | `...siteDocumentColumns()` + `purchasingOrganizationIdColumn()` | `...siteDocumentPolicies({ purchasingOrgWrites: true })` (+ `purchasingGroups`) |
| is owned by a legal entity with an optional site (supplier billing: `site_id` set when one site's) | `legalEntityId` NOT NULL + nullable `site_id` | `...legalEntityDocumentPolicies()` |
| has no scope columns — scope derived from an ancestor that does | — | `...scopeFromOwnerPolicies({ … })` |
| is org-wide with no workspace dimension at all | — | `orgIsolationPolicy()` |

`workspaceHierarchyPolicies` is bidirectional: an LE workspace also sees the rows its sites own.
For LE-owned rows a site may see only once they are shared with it (e.g. a quotation posted to the site), pass
`workspaceHierarchyPolicies({ sharedThrough: { table: <link>, fk: (link) => link.<parentFk>, id: table.id } })`. The link
table must be a site document (`siteDocumentPolicies()`, so a site reads only its own link rows) and its policies must
not read the parent back — otherwise Postgres reports infinite recursion. Annotate the link's FK callback
`(): AnyPgColumn => parent.id` to break the circular type.
`workspaceScopePolicies` is ancestor-or-self only. Choose on that question, not on habit.

Each helper already includes `orgIsolationPolicy()`. Do not add it again alongside them.

## 3. Reach cascades; ownership does not

This is the rule behind `scopeFromOwnerPolicies`, and the bug it was written to fix.

A child's SELECT policy can just prove the parent row exists — the parent's own `reach_read` policy
filters that subquery, so reach flows down for free at any depth.

A child's **write** policy sees the same thing, which means it only ever proves *reach*, never
*ownership*. So every tier must join all the way up to the scoped ancestor and test ownership
itself. Otherwise a site can delete the variants of an org-owned offering it can merely see.

```typescript
// direct child of a scoped table
...scopeFromOwnerPolicies({ owner: offerings, fk: table.offeringId }),

// grandchild — list each intermediate's upward link, nearest parent first
...scopeFromOwnerPolicies({
  owner: offerings,
  fk: table.variantId,
  through: [{ table: offeringVariants, fk: (parent) => parent.offeringId }],
}),

// great-grandchild and beyond — same list, one more entry
...scopeFromOwnerPolicies({
  owner: offerings,
  fk: table.bomLineId,
  through: [
    { table: offeringBom, fk: (parent) => parent.variantId },
    { table: offeringVariants, fk: (parent) => parent.offeringId },
  ],
}),
```

`owner` is always the nearest ancestor that actually **has** `legal_entity_id` / `site_id` — not the
direct parent. If an intermediate gains scope columns, it becomes the owner and the chain collapses.

When a table has several FKs that could reach a scoped ancestor, the path is a **choice**. Pick the
shortest one that terminates at a scoped table.

## 4. Never hardcode a table name, a column name, or a policy body

```typescript
// WRONG — unchecked strings; a typo only fails at migration time
...scopeFromOwnerPolicies({ owner: 'commerce.offerings', fk: 'offering_id' }),
pgPolicy('org_isolation', { for: 'all', using: sql`organization_id = ...` }),

// CORRECT — TypeScript checks every reference
...scopeFromOwnerPolicies({ owner: offerings, fk: table.offeringId }),
orgIsolationPolicy(),
```

`through` takes `{ table, fk }` where `fk` is a **callback**. The callback receives that exact table,
so the column is type-checked against it and a column from a different table cannot be named by
accident.

The same rule applies to raw SQL anywhere in the codebase: interpolate the table object
(`FROM ${goodsReceiptLines}` — it carries its own schema), never `commerce.<table>` as text.

## 5. A table with only restrictive policies is sealed

Postgres computes `allowed = (OR of permissive) AND (AND of restrictive)`. Zero permissive policies
means zero rows pass, for everyone. `orgIsolationPolicy()` is the permissive base every other policy
narrows — if it is missing, the table is either fully open (RLS never enabled) or fully closed.

Known debt, do NOT drive-by fix: `document-counters`, `invoice-items`,
`payments`, `tax-rates` have no policy helper, and 20 legacy tables carry permissive-only `site_*`
policies that OR with `org_isolation` and therefore restrict nothing. Both are deferred to the
LE/SITE_GROUP re-scoping.

## 6. Constraint naming

```typescript
unique('uq_<table>_<cols>')
index('idx_<table>_<cols>')
check('<table>_<what>_chk', sql`…`)
codeCheck('<table>_code_chk', table.code)     // never hand-roll the code regex
```

Use `.nullsNotDistinct()` on a unique that includes nullable scope columns — otherwise two org-owned
rows with the same name both pass.

## 7. Type exports

```typescript
export type Offering = typeof offerings.$inferSelect;
export type NewOffering = typeof offerings.$inferInsert;
```

Always both, always immediately after the table.

### Enums — values are UPPERCASE `SCREAMING_SNAKE`

```typescript
export const purchaseOrderStatusEnum = commerceSchema.enum('purchase_order_status', ['DRAFT', 'SENT', 'RECEIVED']);
export type PurchaseOrderStatus = (typeof purchaseOrderStatusEnum.enumValues)[number];
export const PurchaseOrderStatusValues = {
  DRAFT: 'DRAFT',
  SENT: 'SENT',
  RECEIVED: 'RECEIVED',
} as const satisfies Record<PurchaseOrderStatus, PurchaseOrderStatus>;
```

- Never lowercase, kebab or camel values. An external format (an agent wire protocol, a manifest, a third-party
  API) is mapped at that boundary with a typed map; the enum itself stays uppercase.
- `satisfies Record<…>` makes a missing key or a typo a compile error.
- Renaming a value: drizzle-kit can't rename an enum value. It drops and recreates the type, which fails on live
  rows. Use a `db:generate:custom` migration of `ALTER TYPE … RENAME VALUE 'old' TO 'NEW'`, plus any rewrite of
  saved filters (`table_views.state`, Redis `dt:*`), with the snapshot drizzle computes for the new code.

## 8. No comments on tables, columns, types, or enums

The name is the documentation. A `//` comment is warranted only above a helper whose behaviour is
genuinely non-obvious (see `libs/workspace-scope`), never on a column or a type alias.

## 9. Migrations come from `generate`, never by hand

```bash
pnpm db:generate            # structure changes
pnpm db:generate:custom     # data-only SQL
```

Never author or edit a `migration.sql`. A structure change plus a data change is **two** migrations —
`--custom` copies the previous snapshot forward and so cannot carry a schema change.

`db:generate` is interactive when a rename is ambiguous. It cannot run from a non-TTY, so it must be
run by hand in a terminal.

## 10. Verify the generated policy SQL before it reaches a database

Drizzle diffs against its own snapshot, not against the live database. Before migrating a policy
change, render what the schema actually produces and compare it to `pg_policies`:

```typescript
import { PgDialect, getTableConfig } from 'drizzle-orm/pg-core';

const dialect = new PgDialect();
for (const p of getTableConfig(offeringBom).policies) {
  console.log(p.name, dialect.sqlToQuery(p.using ?? p.withCheck).sql);
}
```

A refactor that is meant to be behaviour-preserving must produce **byte-identical** policy bodies. If
`db:generate` emits DDL you did not expect, the schema changed in a way you did not intend.

There is no local `psql`. To read the live side, run SQL through the repo's own helper on the owner
connection:

```bash
infisical run --env=apw1-local --path=/commerce-service -- node ../../../tools/run-sql.cjs <file.sql>
```

Note that `ALTER POLICY` can change the body and the roles but **not** `AS RESTRICTIVE` or the `FOR`
command — a change to either forces a drop and recreate.
