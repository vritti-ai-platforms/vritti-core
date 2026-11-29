---
description: Select (dropdown) queries — every field a caller can shape is an allow-list the select declares
paths:
  - "**/src/**/*.repository.ts"
  - "**/src/**/*.service.ts"
  - "**/src/**/select*.controller.ts"
---

# Select Queries

A select endpoint answers a picker: `{ options: [{ value, label, description?, groupId?, additionals? }], groups?,
hasMore }`. The caller (a quantum-ui `Select`, an MCP tool, another server) names which source fills each part —
`valueKey`, `labelKey`, `descriptionKey`, `groupIdKey`, `additionalKeys`, `orderByKey` / `orderDirection`.
**The select decides what those keys may name.** Every field is an allow-list; a key outside it is a 400. A caller can
never read a column the select did not choose to offer.

## The shape

```typescript
return this.findForSelect({
  ...selectPageOptions(query),
  value: { default: 'id', allowed: { id: plans.id, code: plans.code } },
  label: { default: 'name', allowed: { name: plans.name } },
  description: { default: null, allowed: { code: plans.code } },
  groupId: {
    default: null,
    allowed: {
      businessId: {
        value: plans.businessId,
        groups: { table: businesses, id: businesses.id, label: businesses.name },
      },
    },
  },
  additionals: {
    allowed: {
      currencyCode: plans.currencyCode,
      businessName: {
        value: businesses.name,
        join: { table: businesses, on: eq(businesses.id, plans.businessId) },
      },
      price: computedAdditional<CurrencyAmountDto | null>(),
    },
  },
  orderBy: {
    default: 'name',
    allowed: { name: plans.name, newest: { by: plans.createdAt, direction: 'desc' } },
  },
  searchKeys: ['name', 'code'],
  where: { isCustom: false },
});
```

`selectPageOptions(query)` carries paging, search and the caller's keys (`requested`); never read `query.*Key`
yourself. `description: { default: null, … }` leaves it empty unless asked for. Every field is named after its caller
key (`valueKey` → `value`, `additionalKeys` → `additionals`, `orderByKey` → `orderBy`) and lists what it allows under
`allowed`.

| Field | Form | Required | Caller key |
|---|---|---|---|
| `value` | `{ default, allowed }` | yes | `valueKey` |
| `label` | `{ default, allowed }` | yes — even with one entry | `labelKey` |
| `description` | `{ default \| null, allowed }` | no | `descriptionKey` |
| `groupId` | `{ default \| null, allowed: { key: { value, groups? } } }` | no | `groupIdKey` |
| `additionals` | `{ allowed: { key: source \| { value, join } \| computedAdditional<T>() } }` | no | `additionalKeys` |
| `orderBy` | `{ default, allowed: { key: sort } }` | yes | `orderByKey` (+ `orderDirection`) |

A source is a drizzle column (`plans.code`) or an `sql<T>` expression over the table and its joins (a computed label).

## Rules

- **Allow what callers use — no more.** Before declaring a list, find every caller of the endpoint (app selectors and
  filters, raw axios calls, MCP tools, server-to-server calls, GraphQL inputs) and allow exactly the keys they send. A
  second key is fine when a caller needs it (`value: { id, code }` when a picker saves the code).
- **The default is what a caller gets by sending nothing**, and must be one of the allowed keys (or `null` for an
  optional field). A bad default throws at the first call.
- **Strict, never ignored.** An unknown key — or any key for a field the select does not have (`descriptionKey` on a
  select without a description) — is a 400 naming what the select offers. Ignoring it would let a picker that asked
  for `code` silently save ids.
- **Additionals** are returned only when requested. A value read through a join names that join; it is added as a
  `LEFT JOIN` only when a requested key needs it, and once however many keys share it. Inner joins, and joins the
  label, search, `where` or `conditions` read, go in `joins` (always applied). A join with `lateral: true` is a subquery
  that reads the row it joins to (`where quants.itemId = ${items.id}`), joined on true when it has no `on`, and comes
  after every join it reads — use one to compute a per-row value once (stock on hand) instead of repeating the same
  subquery in several fields and conditions.
- **Groupings carry their names.** `groups` is a table (`{ table, id, label }`, read only for the group ids on the page)
  or a fixed `SelectQueryGroup[]`; options sort by group first. Never pick a group table from the caller's key by hand.
- **Sorting:** every select states its order: `orderBy.default` is what a caller gets by sending no `orderByKey`, and
  `allowed` is every sort a caller may name (anything else is a 400). A sort is a source, a list of sources (sorted in
  turn: `[purchaseOrders.poNumber, items.name]`), and any of them may fix its direction
  (`{ by: t.createdAt, direction: 'desc' }`); the others take the caller's `orderDirection`, ascending by default. The
  option's value is always the last tie-break, and grouped options sort by group first — neither is written. A
  `distinct` select allows one sort. Defaults by kind: master data by name, admin-ordered data by its sort order,
  documents newest first, stock by first expiry, "primary" entries first.
- **Never** write `query.valueKey || 'id'`, pass `query.additionalKeys` / `query.groupIdKey` / `query.orderByKey`
  through, or build options by hand to dodge the allow-lists. `selectPageOptions(query)` carries the request.
- **Typed additionals:** `findForSelect` infers `option.additionals` from `additionals.allowed` (each optional; a joined
  value is `| null`; a computed one is its `T`). A repository that overrides `findForSelect` keeps the generic signature
  `findForSelect<const TAllowed extends SelectAdditionalDefinitions = Record<never, never>>(config: FindForSelectConfig<TAllowed>, …): Promise<SelectQueryResultOf<TAllowed>>`
  so the types pass through. An override that only calls `super.findForSelect(config)` is deleted.
- A select whose options are built in memory (no table to read columns from) takes no keys; its frontend selector sends
  none.

## Computed additionals

A field the query cannot produce — money (`bigint` minor → `{ currency, value }` via the api-sdk money helpers), UOM
conversion (Decimal, in the uom-conversions service), anything another domain owns — is declared with
`computedAdditional<T>()`: allowed and typed, never selected. The query selects its raw inputs as ordinary allowed
additionals and names them — `computedAdditional<T>({ needs: ['amount', 'currencyCode'] })` — so requesting the field
selects them too; the **service** fills the field after the query, only when `requestsAdditional(query, key)`. Never a
`sql\`null\`` placeholder, never forcing keys into the request.

## Modes — one endpoint, a DTO per mode

When one select serves pickers that need different inputs or fields (plain vs priced suppliers, units vs an item's
units), it has **modes**. The mode travels in the request (`?mode=priced`, or the NATS payload); no mode means the first.

```typescript
export const SupplierSelectModeValues = { PLAIN: 'plain', PRICED: 'priced' } as const;

export class SuppliersSelectQueryDto extends SupplierSelectFiltersDto {
  @Equals(SupplierSelectModeValues.PLAIN)
  mode: typeof SupplierSelectModeValues.PLAIN;
}

export class PricedSuppliersSelectQueryDto extends SupplierSelectFiltersDto {
  @Equals(SupplierSelectModeValues.PRICED)
  mode: typeof SupplierSelectModeValues.PRICED;

  @IsUUID('7')
  pricedItemId: string;
}

export const SUPPLIER_SELECT_MODES = {
  [SupplierSelectModeValues.PLAIN]: SuppliersSelectQueryDto,
  [SupplierSelectModeValues.PRICED]: PricedSuppliersSelectQueryDto,
} as const;
```

- **DTO per mode** with plain decorators: a mode's required input is required, its optional ones optional. Inputs
  another mode uses are not on it, so they are rejected like any unknown field. No `ValidateIf` on the mode. Shared
  filters go in a base class the mode DTOs extend.
- **Handler:** `@SelectModeQuery(MODES)` on HTTP (plus `@ApiSelectModes(MODES)` for Swagger), `@SelectModePayload(MODES)`
  on NATS; the parameter is `SelectModeQueryOf<typeof MODES>`. Both validate the request against the named mode's DTO.
- **Service:** `switch (query.mode)` → one call per mode; computed fields are filled here.
- **Repository:** one `findFor<Mode>SelectOptions` per mode, each declaring that mode's allow-lists, over shared private
  builders for what the modes have in common.

## Frontend side

`fieldKeys` (`valueKey`, `labelKey`, `descriptionKey`, `groupIdKey`, `additionalKeys`) must name keys the endpoint
allows. Send only what the picker needs; never send placeholder keys (`valueKey: 'value', labelKey: 'label'`) — they are
a 400. See `select-filter-conventions.md`.
