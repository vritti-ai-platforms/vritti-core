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

`Select<TFields, TKeys>` types `option.additionals` from the `fieldKeys.additionalKeys` string it is given. There is no
untyped fallback: an option's `additionals` is exactly the fields its keys name, so reads need no guards.

- **`TFields`** — a field map per select endpoint, declared once next to the schemas it describes
  (`src/schemas/<entity>.ts`), mirroring what that endpoint's additionals return. Required fields, real types
  (`CurrencyCode`, enum types, `string | null` only when the column is nullable):
  ```ts
  // What commerce-api/select-api/uom returns as additionals
  export interface UomSelectFields {
    symbol: string;
    allowDecimal: boolean;
    primaryUomQty: number;
    uomQty: number;
  }
  ```
- **`TKeys`** — the keys string, always a **literal** (`as const`). A runtime-built string widens back to `string` and
  fails to compile; a typo or a key not in `TFields` fails to compile. Compose literals with template types:
  `` const PRICED_KEYS = `${ADDITIONAL_KEYS},${PRICED_SUPPLIER_ADDITIONAL_KEYS}` as const ``.
- **The option type** is `SelectedOption<TFields, TKeys>` — a `Pick` of the field map by the keys. Export it from the
  selector (`export type UomOption = SelectedOption<UomSelectFields, typeof ADDITIONAL_KEYS>`) so callers type their
  `onOptionSelect` handlers and state with it.
- **Never guard a typed read**: no `isCurrencyCode(x) ? …`, `Array.isArray(x)`, `typeof x === 'string'`, zod-parsing
  `additionals`, or `'field' in option.additionals`. If a field can be absent, the field map says so (`| null`).
- **Selects with no extra fields** take no generics; reading `option.additionals.x` on them is a compile error.
- Multi-select (`multiple`, `onOptionsSelect`), `SelectFilter`, `transformLabel` / `transformDescription` /
  `renderOption` and static `options` all take the same typed option.
- **Contexts**: `useContextState<TOption>()` holds `selectedOption(s)` as that option type; a select accepts a context
  holding a narrower option view (`SelectContextInstance`).

## Picker modes — one selector, a fixed `mode` that decides the option and the inputs

When a selector is used with different `additionalKeys` (plain vs priced suppliers, units vs an item's units), it gets a
`mode` prop instead of letting callers override `fieldKeys` or probing fields at runtime.

- `mode` is a **fixed set of string literals** from a `XPickerModeValues` const in the schema file
  (`SupplierPickerModeValues = { PLAIN: 'plain', PRICED: 'priced' } as const`). Callers write the literal:
  `mode="priced"`. The default mode is optional (`mode?:`), every other mode required.
- The props are a **union on `mode`**; each member fixes its keys, so the option type follows the mode:
  ```ts
  export type UomSelectorProps =
    | (UomPickerProps<typeof ADDITIONAL_KEYS> & {
        mode?: typeof UomPickerModeValues.UNITS;
        inventoryItemId?: string;
        soldBySupplierId?: string;
        newForSupplierId?: string;
        baseOnly?: boolean;
        excludeId?: string;
      })
    | (UomPickerProps<typeof ITEM_UNIT_KEYS> & { mode: typeof UomPickerModeValues.ITEM_UNITS; inventoryItemId: string });
  ```
- **The mode also decides the inputs**: a mode's required inputs are required props on that member
  (`mode="priced"` requires `pricedItemId`; `mode="itemUnits"` requires `inventoryItemId`); inputs a mode does not use
  are not on it.
- The component branches on `props.mode === XPickerModeValues.Y`, destructures that mode's inputs, and renders
  `<Select<TFields, typeof Y_KEYS>>` with the mode's keys. Wrap props with `DistributiveOmit` (from
  `@vritti/quantum-ui/types/utility`) so the union survives the omit.
- A shared component that receives a workspace's picker through a binding types it with a shared picker type
  (`SupplierPicker = ComponentType<SupplierPickerProps>`) over the keys every workspace's picker has in common.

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

## Pre-configured Selector pattern

```tsx
const ADDITIONAL_KEYS = 'currencyCode,currencyCodes,paymentTermName' as const;

export type LeSupplierOption = SelectedOption<SupplierSelectFields, typeof ADDITIONAL_KEYS>;

export type SupplierSelectorProps = DistributiveOmit<
  SelectProps<SupplierSelectFields, typeof ADDITIONAL_KEYS>,
  'optionsEndpoint' | 'fieldKeys' | 'options' | 'params'
> & { activeOnly?: boolean };

export const SupplierSelector = forwardRef<HTMLButtonElement, SupplierSelectorProps>(
  ({ activeOnly = true, ...props }, ref) => (
    <Select<SupplierSelectFields, typeof ADDITIONAL_KEYS>
      ref={ref}
      label="Supplier"
      placeholder="Select supplier"
      searchable
      optionsEndpoint="commerce-api/select-api/suppliers"
      {...props}
      params={activeOnly ? { activeOnly: true } : {}}
      fieldKeys={{ valueKey: 'id', labelKey: 'displayName', additionalKeys: ADDITIONAL_KEYS }}
    />
  ),
);
SupplierSelector.displayName = 'SupplierSelector';
```

Rules:
- **`optionsEndpoint`, `fieldKeys` and `params` are owned by the selector** — omitted from its props, set after
  `{...props}` so nothing overrides them. Callers never restate `fieldKeys`.
- Defaults (`label`, `placeholder`, `searchable`) go before `{...props}` so callers can override them.
- Destructure only the selector's own named inputs (and `mode`); pass the rest through.
- **Never `as SelectProps` casts** — `DistributiveOmit` preserves the single/multi union.
- `forwardRef` + `displayName`; `export const` for the component, `export type` for its props and option type.

## Pre-configured Filter pattern

Filters wrap `<SelectFilter>` with a hardcoded endpoint and default `name`, typed the same way as their selector when
they ask for additionals (same field map, same `as const` keys).

```tsx
export type PlanFilterProps = DistributiveOmit<SelectFilterProps, 'optionsEndpoint' | 'name'> & { name?: string };

export const PlanFilter = Object.assign(
  forwardRef<HTMLButtonElement, PlanFilterProps>((props, ref) => (
    <SelectFilter
      ref={ref}
      name="planId"
      label="Plan"
      placeholder="Select plan"
      optionsEndpoint="select-api/plans"
      fieldKeys={{ valueKey: 'id', labelKey: 'name' }}
      {...props}
    />
  )),
  { displayName: 'PlanFilter', defaultLabel: 'Plan', defaultName: 'planId' },
);
```

- **`name` is both the form field key and the FilterResult field** — no separate `field` prop; optional with a default.
- `optionsEndpoint` is hardcoded and omitted from the props type.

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
