---
description: Select and Filter component conventions — typed additionals, picker modes, named inputs
paths:
  - "quantum-ui/lib/selects/**"
  - "quantum-ui/lib/components/Select/**"
  - "**/cloud-web/src/**"
  - "**/core-web/src/**"
  - "**/web-mfs/**/src/**"
---

# Select & Filter Conventions

Each app owns its selectors under `src/selectors/<entity>/` (`@/selectors/<entity>`). quantum-ui keeps only the base
`Select` / `SelectFilter` and the static-data selectors (`@vritti/quantum-ui/selects/{currency,locale,timezone,icon,iso-country}`).

## Select API endpoints

All select endpoints live under a `select-api/` prefix (`commerce-api/select-api/<entities>` in commerce), never under
`admin-api/` or `cloud-api/`.

## Typed additionals (quantum-ui ≥ 0.7.0)

`Select<TFields, TKeys, TSource, TClearable, TSort>` types `option.additionals` from the `fieldKeys.additionalKeys` string it is given,
and checks `valueKey` / `labelKey` / `descriptionKey` / `groupIdKey` against `TSource`. There is no
untyped fallback: an option's `additionals` is exactly the fields its keys name, so reads need no guards.

- **`TFields`** — a field map per select endpoint, declared once next to the schemas it describes
  (`src/schemas/<entity>.ts`), mirroring what that endpoint's additionals return. Required fields, real types
  (`CurrencyCode`, enum types, `string | null` only when the column is nullable):
  ```ts
  export interface ItemUnitSelectFields {
    symbol: string;
    decimals: number;
    primaryUomQty: number;
    uomQty: number;
  }
  ```
- **`TKeys`** — the keys string, always a **literal** (`as const`). A runtime-built string widens back to `string` and
  fails to compile; a typo or a key not in `TFields` fails to compile. Compose literals with template types:
  `` const PRICED_KEYS = `${ADDITIONAL_KEYS},${PRICED_SUPPLIER_ADDITIONAL_KEYS}` as const ``.
- **The option type** is `SelectedOption<TFields, TKeys>` — a `Pick` of the field map by the keys. Export it from the
  selector (`export type UomOption = SelectedOption<ItemUnitSelectFields, typeof ADDITIONAL_KEYS>`) so callers type their
  `onOptionSelect` handlers and state with it.
- **Never guard a typed read**: no `isCurrencyCode(x) ? …`, `Array.isArray(x)`, `typeof x === 'string'`, zod-parsing
  `additionals`, or `'field' in option.additionals`. If a field can be absent, the field map says so (`| null`).
- **Selects with no extra fields** use `NoSelectFields` / `NoAdditionalKeys`; reading `option.additionals.x` on them is
  a compile error. A selector that takes no field keys at all (options built in server memory) is
  `DistributiveOmit<SelectorProps<NoSelectFields, never, never, NoAdditionalKeys, TClearable>, 'fieldKeys'>`.
- Multi-select (`multiple`, `onOptionsSelect`), `SelectFilter`, `transformLabel` / `transformDescription` /
  `renderOption` and static `options` all take the same typed option.
- **Contexts**: `useContextState<TOption>()` holds `selectedOption(s)` as that option type; a select accepts a context
  holding a narrower option view (`SelectContextInstance`).

## `fieldKeys` name what the endpoint allows

The server decides which source may fill each part of an option (`select-queries.md`): `valueKey`, `labelKey`,
`descriptionKey`, `groupIdKey`, `additionalKeys` and `orderByKey` must name keys the endpoint's allow-lists contain,
or the request is a 400. `orderByKey` (plus `orderDirection`) names one of the select's allowed sorts: each schema
declares `XSelectSort` beside `XSelectSource`, mirroring the server's `orderBy.allowed`, and the selector passes it as
`TSort` (no `TSort` → `orderByKey` does not compile). Selectors send no sort by default — the server's default applies.

- Send only the keys the picker needs, with the endpoint's real key names (`{ valueKey: 'id', labelKey: 'name' }`).
  Leaving a key out gets the endpoint's default.
- Never send placeholder keys (`valueKey: 'value', labelKey: 'label', descriptionKey: 'description'`) — they are not
  sources, so they are rejected.
- A select whose options the server builds in memory takes no keys; its selector passes no `fieldKeys`.
- Needing a key the endpoint does not offer (a different label, a new additional) is a server change: add it to that
  select's allow-list, then use it.

## Picker modes — the server's modes, chosen by a `mode` prop

A selector whose endpoint has modes (`select-queries.md` → Modes) takes a `mode` prop and **sends it**: `params`
carries `mode` plus that mode's inputs.

- `mode` literals come from an `XPickerModeValues` const in the schema file, matching the server's mode names. The
  default mode is optional (`mode?:`), every other mode required.
- The props are a **union on `mode`**; each member is `SelectorProps<ModeFields, TKeys, XSelectSource, typeof MODE_KEYS, TClearable, XSort>`
  plus that mode's named inputs — required where the mode's DTO requires them, absent where it does not take them.
- Each mode has its own field map (exactly that mode's allow-listed additionals, computed ones included) and its own
  `SelectorDefaults`.
- The component branches on `props.mode === XPickerModeValues.Y` and renders that mode's `<Select<…>>`.

## Named inputs, not `params`

A selector's query params are **named, typed props**, not a free `params` object. The selector omits `params` from its
props and builds the query itself, sending a filter only when it applies (e.g. supplier filters only alongside an item):

```tsx
// WRONG
<UomSelector params={inventoryItemId ? { inventoryItemId, soldBySupplierId: supplierId } : undefined} />
<SupplierSelector params={binding.supplierParams?.(siteId)} />

// CORRECT
<UomSelector inventoryItemId={inventoryItemId} soldBySupplierId={supplierUnitsOnly ? supplierId : undefined} />
<SupplierSelector siteId={siteId} />
```

- Name inputs for what they mean to the caller, and map to the server's param inside the selector
  (`newForSupplierId` → `supplierId`, `siteId` → `enrolledAtSiteId`, `excludeId` → `excludeIds`).
- No binding helpers that build params for a picker — pass the input.
- Older selectors that still take `params` are converted when touched.

## Pre-configured Selector pattern — defaults a usage can replace

A selector owns the endpoint, the mode, its named inputs and its **defaults**. A usage may replace any field key and
the rendering; the option type follows the keys it asked for.

```tsx
export type SupplierSelectSource = 'id' | 'displayName' | 'code' | 'currencyCode';

const ADDITIONAL_KEYS = 'currencyCode,currencyCodes,paymentTermName,purchasingBlocked' as const;

export type SupplierSelectSort = 'displayName' | 'code';

const DEFAULTS: SelectorDefaults<LeSupplierSelectFields, typeof ADDITIONAL_KEYS, SupplierSelectSource, SupplierSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName', additionalKeys: ADDITIONAL_KEYS },
  rendering: { transformDescription: describeSupplier },
};

export type SupplierSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  LeSupplierSelectFields,
  TKeys,
  SupplierSelectSource,
  typeof ADDITIONAL_KEYS,
  TClearable,
  SupplierSelectSort
> & { activeOnly?: boolean };

// A legal entity's supplier picker; form pickers offer only active suppliers
export function SupplierSelector<TKeys extends string = never, TClearable extends boolean = false>({
  activeOnly = true,
  fieldKeys,
  ...props
}: SupplierSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      LeSupplierSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      SupplierSelectSource,
      TClearable,
      SupplierSelectSort
    >
      label="Supplier"
      placeholder="Select supplier"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/suppliers"
      params={{ mode: SupplierPickerModeValues.PLAIN, ...(activeOnly ? { activeOnly: true } : {}) }}
    />
  );
}
```

```tsx
<SupplierSelector name="supplierId" />
<SupplierSelector
  name="supplierId"
  fieldKeys={{ descriptionKey: 'code', additionalKeys: 'paymentTermName' }}
  renderOption={({ option }) => <TermRow term={option.additionals.paymentTermName} />}
/>
```

Rules:
- **Source union** (`XSelectSource`) = the keys the server allows for value / label / description; **field map** = the
  allow-listed additionals. Both in the schema file, mirroring the server.
- **Defaults** (`SelectorDefaults`): the default `fieldKeys` and the rendering the selector used to hardcode
  (`transformDescription`, `renderOption`, `anchor`, `transformLabel`). The default rendering applies only while the
  usage keeps the default additionals. No default additionals → `NoAdditionalKeys`.
- **Order:** `label` / `placeholder` / `searchable` → `{...selectorProps(defaults, fieldKeys)}` → `{...props}` →
  `optionsEndpoint` and `params` last, so a usage overrides rendering but never the endpoint, mode or inputs.
- **Usage overrides replace** a default key by key (`fieldKeys={{ labelKey: 'code' }}` keeps the other defaults);
  `additionalKeys` replaces the whole list. Keys are type-checked against the source union and the mode's field map.
- **A usage that passes `fieldKeys` passes `renderOption`** (a type error otherwise), so it never shows a row written
  for other keys. Build it from `SelectOptionRow` (`@vritti/quantum-ui/Select`), which draws the standard check row,
  or the checkbox row when the list is `multiple`: `renderOption={(row) => <SelectOptionRow {...row} />}`; pass
  `name` / `description` to change its text and `endAdornment` for a badge beside it
  (`endAdornment={<Badge variant="outline">{…}</Badge>}`) instead of hand-writing a row. Filters follow the same rule
  (quantum-ui after 0.8.7): a filter's own field keys beyond a sort come with its own `renderOption`, and a filter shows
  the selector defaults' `renderOption` while the usage keeps the default keys (`anchor` stays selector-only).
- **Generic function component**, no `forwardRef` (React 19: `ref` is a prop; `SelectorProps` has it). `export function`
  for the component, `export type` for props and option types.
- **`TClearable`** is the usage's `clearable`, inferred: left out or `false` → `onOptionSelect` gets the option, `true`
  or a computed boolean → the option or `null`. Every selector takes `<TKeys extends string = never, TClearable extends
  boolean = false>` and passes it to its props type and `<Select<…, TClearable>>`. Selects — single and `multiple` — are
  never clearable by default: a usage that may clear passes `clearable` (there is one `Select`, no clearable variant).
  One that cannot be cleared never empties: a `multiple` keeps its last option ticked. Filters are the opposite —
  clearable by default (their empty state is "no filter") — so every filter takes `TClearable extends boolean = true`.
- **Type parameters** are always `<TFields, TKeys, TSource, …>`: `SelectorProps<TFields, TKeys, TSource, TDefaultKeys,
  TClearable, TSort>`, `SelectorFilterProps<…same…>`, `SelectorDefaults<TFields, TDefaultKeys, TSource, TSort>`.
- **A sort-only `fieldKeys`** (`orderByKey` / `orderDirection`) keeps the selector's rendering and needs no
  `renderOption`; any other key drops the selector's rendering and requires the usage's own.
- **Bindings** that type a shared picker pass the selector itself to a generic picker type
  (`<TClearable extends boolean = false>(props: XPickerProps<TClearable>) => ReactElement`), so shared components can
  still pass `clearable`; `XSelector<never>` pins `TClearable` to false and fits only bindings that never clear. Shared
  filter types are `SelectorFilterComponent`.
- **An endpoint with no sorts** (options built in server memory, no `orderBy`) gives its selector and filter no
  `TSort`.
- **Never cast** to fit a type.

## Pre-configured Filter pattern

```tsx
const DEFAULTS: SelectorDefaults<PlanSelectFields, NoAdditionalKeys, PlanSelectSource, PlanSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name' },
};

export type PlanFilterProps<TKeys extends string = never, TClearable extends boolean = true> = SelectorFilterProps<
  PlanSelectFields,
  TKeys,
  PlanSelectSource,
  NoAdditionalKeys,
  TClearable,
  PlanSelectSort
>;

// A filter by plan
export function PlanFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: PlanFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<PlanSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, PlanSelectSource, TClearable, PlanSelectSort>
      name="planId"
      label="Plan"
      placeholder="Select plan"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="select-api/plans"
    />
  );
}
PlanFilter.displayName = 'PlanFilter';
PlanFilter.defaultLabel = 'Plan';
PlanFilter.defaultName = 'planId';
```

- **`name` is both the form field key and the FilterResult field** — optional with a default.
- Same defaults / override rules as selectors; a filter on a moded endpoint sends its `mode` in `params`.

## quantum-ui internals: SelectProps / SelectFilterProps are not mode unions

Inside quantum-ui, `SelectProps` / `SelectFilterProps` are single shapes with `multiple?: boolean`; the `if (multiple)`
branching happens inside `Select` / `SelectFilter`. Modes are an app-selector concern, layered on top with
`DistributiveOmit`.

## Cross-field prefill — `onOptionSelect`

To prefill field B from the option picked in selector A, have the endpoint return the property as an additional (add
it to the field map and the selector's keys), then set it in `onOptionSelect` — never a `watch` + detail fetch +
`useEffect`:

```tsx
<CategorySelector
  name="categoryId"
  onOptionSelect={(option) => {
    const defaultTaxClassId = option?.additionals.defaultTaxClassId;
    if (defaultTaxClassId && !form.getFieldState('taxClassId').isDirty) {
      form.setValue('taxClassId', defaultTaxClassId, { shouldValidate: true });
    }
  }}
/>
```

## Required pickers whose list is never empty — `clearable={false}` + `selectFirst`

A required form field whose options always include at least one is never cleared and starts on its first option:
leave `clearable` out (false) and pass `selectFirst`. That covers active purchasing groups (the organization's default
group is always active), an item's units (`UomSelector` with `inventoryItemId` and no supplier filter — the primary
unit is always there) and a currency picker limited to a known non-empty list (`includeCodes` of a supplier's or a
party's currencies).

```tsx
<UomSelector name="uomId" label="Unit" inventoryItemId={inventoryItemId} selectFirst />
```

- `selectFirst` picks once per mount and fires `onOptionSelect` as if picked. Where the list depends on a field of the
  same form, remount on that field and pick only once it is set:
  `key={inventoryItemId}` + `selectFirst={!!inventoryItemId}` (the parent's handler still `resetField`s the child).
- Not for lists that can be empty (sites, suppliers, payment terms, a supplier-filtered unit list) — nothing to pick —
  nor for world lists (every country, every currency, every unit), where the first entry is arbitrary; default those
  from context (`useOrgCountryCode`, `useWorkspaceCurrency`) instead.
- Optional pickers that fall back server-side when empty (the add-to-site purchasing group) stay `clearable`.
- To read the option a picker holds, pass a `useContextState()` instance as its `context` and read `selectedOption`;
  never mirror it into `useState` (quantum-ui's `useSelect` is internal).
