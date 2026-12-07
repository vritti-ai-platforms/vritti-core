---
description: RBAC permission gating in the frontend — codes, PermissionGate, permission props, table self-gating
paths:
  - "src/**/*.{ts,tsx}"
---

# Permission Gating (Frontend)

How to gate UI and API calls on the user's resolved permissions. Permissions arrive over the SSE
auth-state stream and are exposed through `@vritti/quantum-ui/PermissionGate`.

## Two axes — render vs enable

- **render = role**: the user's role grants the feature → it's visible. Not granted → it does not exist for them (render nothing).
- **enable = role ∧ plan ∧ BU**: granted but plan- or BU-locked → visible but **disabled with a lock + upsell**, not hidden.

`usePermission(code)` returns `{ granted, locked, available, reason, lockTip, lockTitle, lockDescription }`:
- `granted: false` → hide (render nothing / `null`).
- `granted && locked` → show a lock, disabled; `lockedTip(gate)` gives the copy. `reason` is quantum-ui's generic
  `'UPGRADE' | 'RESTRICTED' | 'SETUP'` — the catalog's `PLAN` / `WORKSPACE` / `SERVICE` lock, mapped (with its wording)
  by `@vritti/platform-ui`, whose `PlatformPermissionProvider` the host mounts in place of `PermissionGateProvider`.
- `available` (= `granted && !locked`) → fully enabled. **Prefer `available` over recomputing `granted && !locked`.**

## Permission codes — NEVER hardcode string literals

Codes are authored in the cloud catalog and shared as `as const` maps in the `@vritti/commerce-permissions`
workspace package, one subpath per feature. Import from the subpath; never write `'uom.view'` inline.

```tsx
// WRONG — silent typo = permanently denied, no compiler help
<Button permission="uom.create">Add</Button>

// CORRECT
import { UOM } from '@vritti/commerce-permissions/uom';
<Button permission={UOM.create}>Add</Button>
```

New feature → add `libs/commerce-permissions/src/<feature>.ts` (`export const X = { … } as const`) + its two-line
`exports` entry in the package.json, then `pnpm --filter @vritti/commerce-permissions build`. Codes MUST match the
catalog exactly.

## Gating surfaces — pick by scope

| Surface | Use for | Behavior |
|---|---|---|
| `<PermissionGate permission=… fallback=…>` | a **view / page / subtree** | children (and their queries) mount **only** when `granted && !locked`; else renders `fallback` |
| `permission` prop on `Button` / `Switch` / `CompactSwitch` / `RowActions` / `DataTable` | a single **action**, **toggle** or a **table** | gated in place — hidden when not granted, disabled + lock when locked |
| `permission` on a `Tabs` `TabItem` | a single **tab** | not granted → the tab is dropped; granted but locked → visible, disabled, lock + upsell tip; the default selection skips locked/disabled tabs |
| `permission` prop on `DangerZone` | a destructive **delete** card | not granted → the **whole card is hidden**; granted but locked → its button disabled + lock. Pass the delete code (e.g. `X.delete`) |
| `permission` prop on a form field (`TextField`, `Select`, `Checkbox`, `RadioGroup`, date pickers, …) | a single **input** | not granted → the field renders nothing; granted but locked → disabled + lock + upsell tip. Pair it with a server `@FieldPermission` (below) — the prop is UX only |
| `FormSection` (automatic) | a **group of inputs** | hides itself when every field inside carries a `permission` and none is granted — no prop; derived from the fields passed as JSX children |
| `usePermission(code)` | bespoke logic | raw `{ granted, locked, available, reason, lockTip, lockTitle, lockDescription }` |

`DangerZone` also takes `showWarning` (boolean) — render the referenced-records `warning` alert only when true (e.g. `warning="…" showWarning={!x.canDelete}`); it does NOT infer visibility from `warning` being set.

### `<PermissionGate>` — the mount-boundary gate

Children mount only when granted **and** unlocked, so their data queries never fire otherwise.
`fallback` is a node **or** a callback. The callback receives the gate result **plus a ready-to-render
`title` + `tip`** that already resolve the not-granted vs granted-but-locked split — render them directly.
**Never import or call `lockedTip` inside a fallback**; that copy is handed to you as `tip`.

```tsx
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';

// title/tip cover both cases (no access / plan- or BU-locked); reason drives the lock icon
<PermissionGate
  permission={UOM.dim.view}
  fallback={({ reason, title, tip }) => (
    <Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />
  )}
>
  <UomDimensionsPage />
</PermissionGate>
```

Need feature-specific copy? The callback still gets `granted`/`reason` — branch and override `title`/`tip` yourself.
**Feature-level** lock displays *outside* a gate that hold the catalog's own lock (sidebar item, upsell panel,
service setup) use `platformLockedTip({ reason, unlockPlans, … })` and `PlatformLockIcon` from `@vritti/platform-ui`.

Must **conditionally mount** (render fallback *instead of* children) — never CSS-hide a still-mounted subtree, or its hooks keep firing. Default (no `fallback`): renders nothing when not granted, a lock chip when locked.

### Action gating — mutations

Gate write buttons/row-actions with the `permission` prop using the **write** code. The API also enforces it
(hard 403 → toast, UI intact), so this is UX, not security.

```tsx
<Button permission={UOM.create} onClick={openAdd}>Add UOM</Button>
```

## DataTable views — self-gate the query hook (do NOT repeat `usePermission` at call sites)

A `DataTable`'s `permission` prop gates the **display** (locked → table shell with a lock empty-state + disabled
filters; not granted → renders nothing). But it **cannot** disable the query that produced its data — the query
lives in the consumer's hook. So a guarded list/table GET would still fire and **403** when locked.

**Rule: bake the gate into that feature's table query hook.** The hook owns its guarded endpoint, so it owns the
`view` permission too — self-gate `enabled`, and return only the query result (no `granted`/`locked` in the response).

```ts
// hooks/uom/useUomTable.ts
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import { UOM } from '@vritti/commerce-permissions/uom';

export function useUomTable(dimensionId: string | null, options?: Omit<UseQueryOptions<…>, 'queryKey' | 'queryFn'>) {
  // The table endpoint is guarded by uom.view — self-gate so a locked/denied user never fires the request
  const { available } = usePermission(UOM.view);
  return useQuery<…>({
    queryKey: [...UOM_TABLE_KEY, dimensionId],
    queryFn: () => getUomTable(dimensionId as string),
    ...options,
    enabled: !!dimensionId && available && (options?.enabled ?? true),
  });
}
```

```tsx
// UomTable.tsx — call site stays clean: no usePermission, no enabled wiring
const uomTableQuery = useUomTable(dimensionId);                     // fetch self-gated
const uomTable = useDataTable({ columns, query: uomTableQuery, … });
<DataTable table={uomTable} permission={UOM.view} … />               // display gated by the prop
```

So the fetch gate lives in the hook and the display gate lives in `DataTable` — both from the same code, zero
boilerplate at the call site. `usePermission(CODE)` runs in both spots; that's fine (cheap context read).

## Invalidations

Default `invalidateQueries` (`refetchType: 'active'`) is safe with gating: a gated-out (unmounted / disabled) query
is **inactive** → only marked stale, not refetched, so no request/403 fires; it refetches when it next becomes active.
**Never pass `refetchType: 'all'`** on a permission-gated query — it force-refetches inactive queries and hits the 403.
Permission changes propagate via SSE → `PermissionProvider`, not via query invalidation.

## Backend pairing (context)

- **Mutations** (`POST/PUT/PATCH/DELETE`) are hard-guarded with `@RequirePermission(CODE)` on the gateway controller.
- **Views** (`GET`) are gated **client-side**; only guard a list/table GET on the server when the UI also gates it
  (via the self-gated hook above) — otherwise the 403 tears down the page.
- **Gated request fields** — a field that unlocks extra behaviour (e.g. `createOffering` also creates an offering,
  its variant and BOM line) is declared on the gateway request DTO / GraphQL input with `@FieldPermission`, and the
  global `PermissionInterceptor` enforces it from the same cached permission set as `@RequirePermission`:

  ```ts
  import { FieldPermission } from '@/rbac/decorators';

  @FieldPermission(
    [ORG_OFFERINGS.add, ORG_OFFERINGS.variants.add, ORG_OFFERINGS.variants.bom.add], // every code required
    (value) => value === true,                                                        // when the gate applies
  )
  @IsOptional()
  @IsBoolean()
  createOffering?: boolean;
  ```

  - The condition is `(value, payload) => boolean`; omitted, it defaults to "sent and not `null`/`false`".
  - It runs **before** `ValidationPipe`, so it sees **raw** values (JSON strings for dates, plain objects for
    nested DTOs). Keep it synchronous and pure — anything needing a DB read belongs in the service.
  - REST reads the `@Body()` payload, GraphQL the `@Args()` payload (a named arg like `@Args('input')` is resolved).
    Only top-level fields of that DTO/input are inspected; parent-class gates are inherited.
  - Require the codes of the feature the field reaches into (here `offerings`), not a new code on the calling
    feature — revoking the owning feature's permission must stop the behaviour everywhere.
  - Never thread `@Req()` / `request.auth` into a gateway service to hand-check a permission.
```
