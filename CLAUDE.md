# vritti-core

pnpm workspace monorepo containing the VAP (Vritti AI Platform) backend and frontend.

## Apps

| App | Stack | Port | Path |
|-----|-------|------|------|
| core-server | NestJS + Fastify + Drizzle | 3000 | `apps/core-server/` |
| core-web | React + Rsbuild + Tailwind v4 | 3012 | `apps/core-web/` |

## External Dependencies

`@vritti/quantum-ui` and `@vritti/api-sdk` are consumed as **published npm packages**, and so are Vritti's
platform packages from the `../vritti-platform` repo: `@vritti/platform` (`/catalog` browser-safe catalog types,
`/licensing` catalog resolution and signed documents, `/tenancy` workspace NATS headers + `Rpc*` decorators, workspace
roles, signed requests) and `@vritti/platform-ui` (the catalog's locks as quantum-ui gate results, `OrgContext`).
api-sdk and quantum-ui stay generic; anything Vritti-specific lives in the platform packages. All are pinned in each
app's `package.json`; their source lives outside this repo at `../quantum-ui`, `../api-sdk` and `../vritti-platform`. `@vritti/quantum-ui-native` is still **linked** locally (`link:../quantum-ui-native` override) for core-app/commerce-ma. For local development against unpublished quantum-ui/api-sdk changes, use `pnpm link` or a temporary `overrides:` block (do NOT commit it — CI resolves from the registry), rebuild the package (`pnpm build`), and reload the consuming dev server — a stale bundle causes runtime `undefined` errors.

### quantum-ui components — import per-subpath, never the barrel
`import { Button } from '@vritti/quantum-ui/Button'` (NOT `from '@vritti/quantum-ui'`). Prefer an existing component over hand-rolled HTML; if one's missing, add it via the quantum-ui-architect. Key surfaces: layout (`PageHeader`, `PageContent`, `Card`, `DetailField`, `Tabs`, `DangerZone`, `Empty`, `Sidebar`), data (`DataTable` + `RowActions` + cell comps, `TreeView`, `Sortable`, charts), forms (`Form`+`FormSection`, `TextField`/`Select`/`Switch`/`CurrencyField`/…), overlays (`Dialog`, `DropdownMenu`, `Tooltip`, `Alert`, `Sonner`), gating (`PermissionGate`, `usePermission`), app-local selectors `@/selectors/<entity>` (each app owns its own under `src/selectors/<entity>/`; quantum-ui keeps only the base `Select` plus the static-data selectors at `@vritti/quantum-ui/selects/{currency,locale,timezone,icon,iso-country}`), and hook/util subpaths (`/hooks`, `/format`, `/money`, `/lodash`, `/slug`, `/icons`, `/store` — zustand, the same copy DataTable runs on; never import `zustand` directly). The **`permission` prop is built into** `Button` / `Switch` / `CompactSwitch` / `DataTable` / `RowActions` items / `Tabs` `TabItem` / `DangerZone` (which also has `showWarning`) — pass the code, don't wrap in a manual `usePermission(...).granted &&`. **`RowActions` items and `DangerZone` also take `confirm`** (`true` or `ConfirmOptions`) — use it instead of a hand-written `useConfirm` handler, and **return `mutateAsync`** from its `onClick` (with `useConfirm()`, pass `onConfirm: () => mutation.mutateAsync(…)`) so the confirm loads until the request settles; see `.claude/rules/frontend-conventions.md`. Full catalog + gating rules: `.claude/rules/permission-gating.md` and the `vritti-frontend` agent.

## Commands

```bash
pnpm dev:dev1         # Start every app on dev1-local (a dev1 DbLab clone — `pnpm db:tunnel:dev1 <port>` first)
pnpm dev:apw1         # Start every app on apw1-local (production data — `pnpm db:tunnel:apw1` first)
pnpm build            # Build all projects
pnpm lint             # Lint all projects (Biome)
pnpm test             # Run unit tests
pnpm test:db          # Run the microservice API tests on a real Postgres (needs Docker)
pnpm test:api         # Run core-server's REST and GraphQL tests with commerce behind it (needs Docker)
pnpm test:web         # Run the browser tests on the built web app (needs Docker)
pnpm test:e2e         # Run e2e tests
pnpm check            # Biome check --write across all
nx graph              # Show project dependency graph
npx nx release        # Version bump + changelog (conventional commits)
```

## Testing

| Scope | Tool | Location |
|-------|------|----------|
| Microservice APIs, on a real Postgres | Jest + Testcontainers | `<feature>/tests/*.db-spec.ts` in `apps/microservices/commerce-service/` |
| core-server's REST and GraphQL, with commerce behind it | Jest + Supertest + Testcontainers | `e2e/core-server-e2e/` |
| Rules and calculations | Jest + SWC | `*.spec.ts` in `apps/core-server/`, `apps/microservices/*/` |
| Screens in a browser, on the same servers | Playwright | `e2e/core-web-e2e/` |

## Structure

```
vritti-core/
├── apps/
│   ├── core-server/     # NestJS backend
│   └── core-web/        # React frontend
├── e2e/
│   ├── core-server-e2e/ # API e2e tests
│   └── core-web-e2e/    # Browser e2e tests
├── libs/                  # Future shared packages
├── .claude/rules/         # Convention rule files
├── biome.json             # Shared linter/formatter
└── nx.json                # Nx config with versioning
```

## Auth & Session Architecture

- Auth routes are top-level: `/auth/*` (NOT nested under another prefix)
- Session types: ONBOARDING, CLOUD, COMPANY, RESET, ADMIN
- `@RequireSession(SessionTypeValues.NEXUS)` restricts endpoints to a session type
- Default session type: `['NEXUS']` (configured via `configureApiSdk({ guard: { defaultSessionTypes: ['NEXUS'] } })`)
- `@RequireSession()` replaces the old `@Admin()`, `@Onboarding()`, `@Reset()` decorators

## Permission Codes (RBAC)

Commerce permission codes live in **3 layers that MUST stay identical** (a mismatch fails closed):

1. **Lib** `libs/commerce-permissions/src/<feature>.ts` — `export const ORG_X = { featureCode, view, add, edit, delete, <sub>: { view, add, edit, delete } } as const`. Full dotted codes `org.<feature>.<action>`; sub-resources are **nested groups** (e.g. `ORG_PEOPLE.addresses.view`, `ORG_INVENTORY_ITEMS.mrp.edit`). Rebuild the lib after edits (`pnpm --filter @vritti/commerce-permissions build`); consumers import the built `dist/`.
   **Codes follow the screen**: the word on the tab or button (`measures`, never a table's old name), and an action with
   its own button and consequence has its own code (`toggle`, `post`, `cancel`, `send`, `release`) — `add`, `edit` and
   `delete` only create, change and delete. The button and the endpoint check the same code. Renaming one: add the new
   code beside the old with the same grants, deploy, then remove the old.
2. **Cloud catalog** — authored through the **Vritti Admin MCP server** (the `scripts/catalog/*.mjs` scripts are gone).
   One call does the whole chain: `author_permissions` with `feature: { code, scopes: [ORG, LE, SITE] }`, the permission
   rows (`platforms: ['WEB']`, `dependsOn` per the graph below), `unlockInPlans`, `grantToRoleTemplates` and
   `snapshot: true`. Every write takes `dryRun: true`. A permission is inert until it exists on the feature, names a
   surface, is unlocked by a plan, is granted by a role template, and the version is snapshotted. `dependsOn`:
   `add/edit/delete/toggle/export→[view]`; `<sub>.view→[view]`; `<sub>.{add,edit,delete}→[<sub>.view]`. `code` in a def
   is the BARE action and the group supplies the prefix; feature codes repeat per scope, so always name the scope.
   Read the server's `add_permission_code` prompt and `vritti://catalog/conventions` resource before authoring by hand.
3. **Enforcement** — gateway controllers: class `@RequireFeature(ORG_X.featureCode)` + per-endpoint `@RequirePermission(ORG_X.action)` (`GET`→view, `POST`→add, `PATCH`→edit, `DELETE`→delete; sub-resource paths → nested code). Frontend gating surfaces (`DataTable`/`Button`/`Switch`/`CompactSwitch`/`RowActions`/`Tabs` item/`DangerZone` `permission` prop + `usePermission` self-gated query hooks) → see `.claude/rules/permission-gating.md`.

## Activity Log

Who did what to a record lives in ONE `activities` table per service (`@vritti/platform/activity/server`), shown as a
record's Activity tab, a feature's Activity page and My Activity (`GET /account/activities/commerce`). Commerce's record
types, actions, params, features and slugs are written once in **`libs/commerce-activities`** and imported by
commerce-service, core-server and commerce-mf — never redeclared. Record with `ActivitiesDomainService.record(
<type>ActivitySubject(id), entry)` in the write's transaction (the actor comes from the request; deletes before the
delete). The gateway keeps **per-feature routes** on each feature's controller, gated by its `<feature>.activity.view`.
The web maps each record type in `commerce-mf/src/components/activity/entries/` (`ACTIVITY_ENTRIES`). The feed's saved
state is context state; density is a browser preference. Full rules and the add-a-feature checklist:
`.claude/rules/activity-log.md`.

**Live updates**: recording an activity also tells everyone else's screens to read the record again. Every new record
type, web query and mobile query has to be wired for it: `TABLES_OF` and `READERS` in `commerce-mf/src/hooks/shared/`,
`registerRecordQueries` in commerce-ma. What to add for what: "Live updates" in `.claude/rules/activity-log.md`.

## Form Default Values (react-hook-form)

Set `defaultValues` by **what the control is**, never by habit. quantum-ui's `<Form>` wraps every field in a `Controller` and calls `reset()` on `resetOnSuccess` and on Cancel, so the default is what the field returns to.

| Field | Default | Why |
|---|---|---|
| **Select / ID / lookup** (selectors, `currencyCode`, `uomId`, …) | **Omit** | `undefined` is native "nothing chosen"; `''` counts as a selection and fires a bogus resolve request (`values=&offeringId=` → 400 from `@IsUUID`) |
| **Text input** (`TextField`, `TextArea`, `PhoneField`) | `''` | Must stay controlled — `undefined` triggers React's uncontrolled→controlled warning, and `reset()` can't clear an uncontrolled input (stale text in the next dialog) |
| **Boolean** (`Switch`, `Checkbox`) | real `true` / `false` | Same controlled-input rule, and the off state is a real value |
| **Business default** (quantity `1`, first currency, a default enum) | the real value | It's data, not a placeholder |
| **Edit forms** | the existing record | Obviously |

- Clear a dependent field with `form.resetField(name)`, never `setValue(name, '')`.
- UUID fields use `z.uuid()` — never the deprecated `z.string().uuid()`, and never `z.string().min(1)` for an ID. A required select is `z.uuid('Variant is required')`; that one message also covers the missing (`undefined`) case.
- A required non-UUID string needs its message on the base type too — `z.string({ error: 'Name is required' }).min(1, 'Name is required')` — because `undefined` never reaches `.min(1)`.
- A dependent selector takes `parentId: string | undefined` and passes no `optionsEndpoint` until the parent exists.

## Units of Measure (UOM)

Two layers (commerce-service):

- **The standard list** — `db/schema/standard-unit-list.json` (read through `standard-units.ts`): every measure (Weight,
  Volume, Length, …) with its main unit first, and the packing units (Box, Strip, Dozen). It is shown to every
  organization switched off, and nothing is seeded: adding a unit (`OrgUomService.createFromList`) adds the
  organization's rows for its measure, its main unit and itself. Removing it deletes the row, refused while anything
  uses it. A listed unit's size never changes once published, as organizations hold a copy.
- **Organization units** — `uom` (`is_standard`, `un_code`) in `uom_measures` (`standard_code`, null for the
  organization's own, which is added together with its main unit). A measure has exactly one **main unit** and every other unit of it is sized in that one:
  `uom_qty` of it = `base_uom_qty` of its base, one level deep, so a unit's group is `coalesce(base_unit_id, id)`. A
  **packing unit** has no measure and stands alone, or is a fixed number of another one (dozen = 12 pieces).
  `base_offset` (°F, K) is for properties only; such a unit never counts stock. Sizes are whole numbers (`bigint`).
- **An organization's own unit**: adding one the list has is refused ("Add it from the list instead"). Adding a standard unit
  that repeats an own one takes its row over when the size is the same, and is refused when it differs.
- **Decimals** — `uom.decimals` (0 to 3) is how many a quantity in the unit takes; there is no Allow Decimal. Checks and
  messages are in `db/schema/quantity-decimals.ts`; entered quantities go through `assertQuantitiesFit` /
  `toPrimaryUomQuantity`, never rounded. On the web pass the unit's `decimals` to `TextField`, `QuantityField` and
  `zodNumericField`.
- **Item weights, volumes and sizes** are stored in grams, millilitres and millimetres, each with the unit it was
  entered in (`weight_uom_id`, …; null = the small unit). `db/schema/item-figures.ts` converts both ways.
- **Item conversions** — `inventory_item_uom_conversions`: `uom_qty` of a unit = `primary_uom_qty` of the item's **stock
  unit** (`inventory_items.uom_id`). Only on main units; one side is 1; exact at the stock unit's decimals. One measured
  by batch (below) takes any two whole numbers, as its usual size.

Every stored quantity is in the item's stock unit (`decimal(12,3)`); a document line keeps its unit plus that quantity.

**Measured by batch** (cheese wheels, milk fat): one conversion of an item may have a size of its own in every batch,
`inventory_item_uom_conversions.size_kind` (`FIXED`, `PIECES_BY_BATCH`, `CONTENT_BY_BATCH`), with the difference from
the usual size it allows (`tolerance_percent`). Only for items tracked by lot.

- A batch is measured once, at its goods receipt or opening stock (`UomConversionsDomainService.measureBatch`), and
  keeps its size in `inventory_item_lot_uom_sizes`. The same lot number at another size is refused on posting.
- **Stock and its value stay in the stock unit**; the pieces are counted beside it (`pack_uom_id`, `pack_qty`,
  `reserved_pack_qty`). Every write that moves such stock moves both, and the last piece takes the weight that is left.
- Orders use the usual size; receipts, picking and invoices the real one. Sales are charged by the weight picked; an
  online order is paid at the usual weight and refunded when lighter, never charged more.
- **Priced by content**: `content_uom_id` + `content_unit_price` keep the agreed price (800 a kg of fat) and
  `unit_price` is what the goods come to at the usual content. A request says so with `pricedByContent`; a content unit
  only prices, it never counts stock.
- The maths is in `db/schema/batch-sizes.ts` and `db/schema/content-prices.ts` — never re-implement it.

**Resolving a unit for an item** — the same order everywhere: the stock unit → the item's own conversion → the stock
unit's group (global ratios) → through the item's conversion on another unit of the unit's group (q = 100 kg × "1 kg = 2
jar" = 200 jar). Every unit but the stock unit and the item's own conversions must come out exact, or the item isn't
offered it.

**One definition each — never re-implement:**
- SQL: `itemUnits()` (the units an item can use) and `stockUnitsPerUnit()` (a unit's size in stock units) in
  `db/schema/inventory-item-uom-conversions.ts`; `itemUnitRecords()` in `db/schema/item-unit-records.ts` lists every table
  pairing an item with a unit — add a new such table there.
- Code: `UomConversionsDomainService` (`resolveFactor(s)`, `findUnitRatios*`). Conversion math is `Decimal` only — no
  JavaScript arithmetic on quantities or ratios.
- Database backstop: deferred constraint triggers in `db/objects/03-uom-base-units.sql` (replayed on every deploy).

**Edits that would change what stored figures mean are refused:** an item's stock unit once it has stock, records or
site levels; a conversion's size (or deleting it) while the item has records in that unit's group; fewer
decimals than recorded quantities need (`commerce.unit_quantities_over_decimals` in `db/objects/12-unit-decimals.sql`
names where — add a new table holding quantities there); entered sizes above `MAX_UOM_QTY` (int4).

**Pickers:** `UomMeasureSelector`; `UomSelector` modes `units` (`measureId`, `kind`, `excludeId`), `itemUnits`, `supplierUnits`,
`newSupplierUnits`, `quotation`. Item-unit sizes are filled in by `select/services/unit-pickers.service.ts`.

**Drizzle pitfall:** in a subquery over a single table, drizzle writes the selected columns without their table name, so
an outer table's column used there silently reads the inner table. Keep outer columns out of such select fields.

## Stock Valuation

What a site's stock of an item is worth lives on the item at the site (`inventory_item_sites`), following SAP's
material valuation at the plant: a **price control** (Moving Average or Standard), the **valuation price** of one stock
unit, the **stock value** of everything on hand (`stock_value`; the price is value ÷ quantity, so nothing drifts on a
rounded price) and **valued per batch** (`valued_per_batch`, SAP's valuation per batch: stock leaves at its batch's
own cost; only for an item tracked by lot or serial number at a moving average, switched only while the site holds
none).

- **One service moves it:** `ItemValuationDomainService` — `applyReceipt`, `applyIssue`, `applyReturn`,
  `applyInvoiceDifference`, `setPrice` — with the maths in `valuation-math.ts`. Every write that changes stock on hand
  calls it in the same transaction (goods receipts, deliveries and their package material, stock adjustments, supplier
  invoice re-costing, deliveries taken back); a move between two locations of one site does not. Each call logs a row in
  `inventory_item_site_valuation_changes`, and the stock ledger entry carries the movement's `value`.
- **Batches keep what they cost** (`unit_cost`, `quant_cost`, `quant_value`): the record of what was paid, read for
  valuing only when the item is valued per batch. Stock value on screens is `siteItemStockValue` /
  `itemStockValueAtSite()` in `db/schema/inventory-item-sites.ts`, never a sum of `quant_value`.
- **Stock to another site of the same company** arrives at the sending site's valuation price; an invoiced one at the
  purchase order line's price.
- **A legal entity's settings** (`legal_entity_valuation_settings`): the price control its sites' new items start with
  and whether it reports first in, first out. Add to Site takes price control, valued per batch and a starting price;
  a standard price has to be given.
- **Period-end runs** (`valuation_runs`, `valuation_run_items`, `ValuationRunsDomainService`): first in, first out
  (stock on hand valued from the latest receipts back, read from the change log) and lowest value (the lower of the
  book value and the last receipt price). A run reports beside the book value; it changes no price and posts nothing.

## Delivery Costs (freight, insurance and customs)

Freight, insurance and customs agreed before an order are SAP's **planned delivery costs**; a charge an invoice adds that the order
did not expect is an **unplanned delivery cost**. A cost on stock has one of five fixed categories (`cost_category`:
ITEM, FREIGHT, INSURANCE, CUSTOMS, UNPLANNED_DELIVERY_COST; an order plans freight, insurance and customs, `BILLED_COST_CATEGORIES`) — there is no organization list of cost categories.

- **Supplier terms** (`supplier_delivery_costs`, breaks in `supplier_delivery_cost_scales`): per purchasing organization,
  for everything ordered from the supplier or for one supplier item (the item's wins over the supplier's for the same
  category and way of charging); FIXED (on each line, or once for the whole order and shared by value, quantity or
  equally), PER_QUANTITY (of a named unit), PER_GROSS_WEIGHT / PER_NET_WEIGHT / PER_VOLUME (of a unit of weight or
  volume, from what the item weighs and fills — a pack's own weight and volume first) or PERCENT of the goods; in any
  one currency, dated, optionally paid to another supplier. A new term ends the same one already running the day
  before.
- **Who bills it** (`payee_supplier_id`): the supplier of the goods, or another supplier marked for it —
  `suppliers.is_carrier` for freight, `is_insurer` for insurance, `is_customs_agent` for customs; any may be set, none
  on one of our own sites.
  `billsDeliveryCost(category)` in `db/schema/delivery-costs.ts` is the only definition, read by the services and by the
  `biller` mode of `select-api/suppliers` (enrolled anywhere or not). Checked when it changes: whoever bills a cost
  already stays, and a term copied onto an order keeps its biller.
- **On the order** (`purchase_order_delivery_costs`, each line's share in `purchase_order_item_delivery_costs`): the
  supplier's terms in force on the order date are copied when the order is made, an item's when its line joins — one
  of a kind, the order's currency first. A cost agreed in another currency keeps its amount in that currency
  (`amount_currency_code`) and is converted at the rate the order keeps from it (`conversion_ratios`), else the
  organization's purchasing rate on the order date, which the order then keeps; with neither it charges nothing
  (`is_rate_pending`) until a rate is set on the order. `PurchaseOrdersDomainService.syncTotalAmount` works the
  shares out again after every line change; a cost not changed on the order follows its term and breaks, one changed
  there keeps what was entered. They sit apart from `total_amount` (goods only), so the approval limit never counts
  them. An order to one of our own sites takes none.
- **Not known yet**: a cost per quantity, weight or volume whose lines can't all be counted (an item with no weight)
  has no amount, never 0. Sending or confirming the order is refused naming the items (`requireWorkedOut`); once the
  weight is added, Work Out Again counts it.
- **Goods receipt**: each receipt takes its lines' shares in proportion to what the line has received
  (`purchase_order_delivery_cost_receipts`), adds them to the stock value through `ItemValuationDomainService` and books
  them on the batches as FREIGHT, INSURANCE or CUSTOMS. That row is what is owed, to whom, until an invoice settles it.
- **Invoice**: a `DELIVERY_COST` line names such a row and a quantity; posting marks it settled and only the difference
  between the invoiced amount and what the receipt took moves stock. A `CHARGE` line stays one untyped amount.
- The maths (`deliveryCostShares`, `deliveryCostSharesIn` across currencies, `deliveryCostRateAt`,
  `deliveryCostReceived`) and the entry checks are in `db/schema/delivery-cost-math.ts` — never re-implement them.

## Imports (duty and customs)

Goods from abroad are their own process, not a freight cost with customs as its supplier. **Customs is never a
supplier**: what it charges is on a customs declaration.

- **Import rules** (organization, feature **Import Rules**; nothing about a country is in code): `import_charges` in the
  order a country works them out (`sequence`; on the customs value, on earlier charges through `import_charge_bases`, or
  both; `is_recoverable` = never in stock), `import_tariffs` (longest matching commodity code → its country of origin →
  the latest that has started) and `import_value_rules` (whether freight and insurance count, and the percentage of the
  goods assumed for one that is not known).
- **Import consignment** (`import_consignments`, legal entity, feature **Import Consignments**): whole announced inbound
  deliveries of one site that go through customs together (`import_consignment_lines`, one per delivery line). While a
  delivery is on one its lines stay as they are. Under DDP the supplier imports the goods, so there is none.
- **Its own costs** (`import_consignment_costs`): FREIGHT, INSURANCE and CUSTOMS (the clearance fee), each billed by who
  is marked for it or a supplier of the goods (`biller` picker with `importConsignmentId`), in any currency at a rate it
  keeps (the purchasing rate unless given). The consignment bears customs instead
  of the order's delivery costs, and freight or insurance too once it has a cost of its own for it
  (`ImportWorkingsDomainService.borneBy`); until then the order's counts in the customs value and lands on stock.
- **Customs declaration** (`customs_declarations` with lines and charges): a draft starts from what the rules work out;
  goods are converted at the customs rate type unless customs' own rate is entered;
  the customs value and each charge can be entered as customs assessed them. Posting clears the consignment. A later
  assessment is an amendment that supersedes the posted one; a posted one never changes. Paid by us (`paid_on`) or by a
  customs agent, who bills it.
- **On stock** (`import_landed_costs`, what each receipt item took of the duty and of each cost): a goods receipt takes
  its part of the estimate, or of the assessment once posted, and is refused naming what is missing while any of it is
  not known. `ImportLandingService.reconcile` works it out again and moves only the difference, booked under
  `IMPORT_CONSIGNMENT`: call it after every write that changes a cost, a declaration or what a consignment carries.
- **At the site** there are no import screens: the inbound delivery shows its import's status, and
  `GET {site,le}/inbound-deliveries/:id/receipt-blockers` names what a goods receipt of it would be refused for
  (`ImportLandingService.findReceiptBlockers`, the same check the receipt makes).
- **Activity**: the consignment's writes are recorded in its legal-entity API services, rule changes in
  `organization/import-rules`; costs and declarations are recorded on their consignment.
- **Invoices**: an `IMPORT_COST` line settles one cost in full (`invoiced_value`; stock takes the difference), a
  `DUTY_REIMBURSEMENT` line asks back duty an agent paid, up to what customs charged, and moves no stock.
- The maths is in `db/schema/import-charge-math.ts` and `import-working-math.ts` (`workOutImport`): amounts in the legal
  entity's currency, `null` = not known, never 0. Never re-implement it.

## How a Supplier Is Bought From

There is no purchase type. A supplier's buying terms in a purchasing organization (`supplier_po_enrollments`) carry three
settings that do not depend on each other, as SAP keeps them. An order copies `ordering`; **each order line** copies
`confirmation` and `invoicing` and may change them until a goods receipt counts it (`purchase_order_items`,
`PurchaseOrderItemsDomainService.findDefaultControls`):

- **Confirmation** (`confirmation`: NONE, ORDER_CONFIRMATION, INBOUND_DELIVERY): what the supplier sends before the goods.
- **Invoicing** (`invoicing`: SUPPLIER_INVOICE, INVOICE_WITH_GOODS, SELF_INVOICING). A self-invoiced line at an estimated
  price is left to the supplier's invoice (`selfInvoiced`), as SAP allows no estimated price under ERS.
- **Ordering** (`ordering`: ORDER_REQUIRED, RECEIPT_WITHOUT_ORDER_ALLOWED). Goods received with no order still get a
  purchase order made behind them, and have nothing to confirm (`supplier_po_enrollments_controls_chk`).

**Delivery and invoice controls** sit beside them, as on SAP's order item. The buying terms hold the defaults; a supplier
item's purchasing data (`supplier_item_purchasing_data`, the site's own first, then every site) overrides the delivery
limits; each order line keeps its own and may change them while the order is live
(`PurchaseOrderItemsDomainService.setControls`). An order to one of our own sites keeps none.

- **Delivery limits** (`under_delivery_tolerance_pct`, `over_delivery_tolerance_pct`, `unlimited_over_delivery`): posting a
  receipt of more than the line accepts is refused. The maths is in `db/schema/purchase-deliveries.ts` — never
  re-implement it.
- **Delivery completed** (`delivery_completed`): nothing more is expected and nothing counts as on order; goods that still
  come can be received, and what is short does not go back to the purchase. A receipt item sets it by `delivery_completion`
  (AUTOMATIC within the limit, COMPLETED, MORE_EXPECTED). Cancelling open quantity is only for orders to our own sites.
- **Invoice matching** (`invoice_matching`): GOODS_RECEIPT, or PURCHASE_ORDER so the invoice may be entered before the
  goods. **Final invoice** (`final_invoice`): no more invoices are expected.
- **An invoice is entered as printed.** What it bills beyond what came is kept on a line with no receipt
  (`prepareEntered`), which holds payment (QTY_NOT_RECEIVED) and never touches stock. It either waits — a later receipt
  matches it (`matchAwaitingGoods`) — or is refused (`is_refused`): the invoice posts at its printed total and a credit
  note, kept in step by `syncRefusalCredit`, takes the refused lines off what is owed. Sums of what is invoiced leave
  refused lines out. A price by content can't be billed beyond what came. A hold blocks payment, never posting.

**One of our own sites is not a setting**: it follows from `suppliers.supplying_site_id`, takes none of the three (the
API refuses them) and is always ordered, shipped and received. Ask the helpers in `db/schema/purchase-controls.ts`
(`purchaseWayOf`, `ordersFirst`, `invoicedWithGoods`, `selfInvoiced`, `purchaseFlowSteps`, …) — never compare the
columns by hand.

**What one of our own sites may supply, and at what price**: where an invoice follows between the two sites (another
company, or another tax registration of the same one) the item has to be on sale in the catalog of the supplying site's
internal supply sales area. Otherwise the site is not listed as a supplier for the item, and allocating to it is refused.
Releasing takes the price from that catalog, so the draft order has it from the start; an item the catalog gives no price
for is not released, with why, and sending prices the order again. Stock that moves with no invoice needs no catalog and
has no price. Ask `InternalSupplyService.findSaleRefusals` / `findPriceRefusals`; core-server sends the sites'
`siteTaxContexts` with every request that lists, allocates or releases.
Only a purchasing organization reads those catalogs, through row-level security: `salesOrgOwnedPolicies({ supplyReads })`
on the catalog and price tables, with the sales orgs our sites supply each other through sent as `salesOrgIds`; the
cost comes from the supplying site's valuation, which it reads as one of its sites. A legal entity sends such an order
at the prices its lines hold and can't change its items.

**What screens show for one of our own sites**: nothing is stored on an allocation to it, and an order no invoice follows
keeps no price. `InternalSupplyService.findSupplyPrices` works out what an allocation shows (the catalog's price on its
order day, or the supplying site's valuation price where no invoice follows) and `findPurchaseOrderCost` what an order's
lines and total cost (`GET …/purchase-orders/:id/supply-cost`); the order lists get it for a whole page at once
(`findPurchaseOrderTotals`, each row's `supplyTotal`) and the printed and emailed order names no price. All only show: the goods move at the supplying site's
cost on the day they ship. A purchasing organization or legal entity reads that cost; the receiving site is told there is
no invoice, never given wider access.

**Payment term**: required on every supplier's buying terms. An order to one of our own sites carries none within one
company; from another company it carries the receiving site's own (`supplier_po_enrollment_site_terms`) or else the
buying terms', from the moment it is made (`SupplierEffectiveTermsDto.paymentTermOf`). A legal
entity's own default term (`supplier_le_enrollments.default_payment_term_id`, for invoices with no order) is required for
an outside supplier and refused for one of our own sites, whose invoices are never entered.

## Exchange Rates

A rate is never a decimal: it is two whole numbers, like a unit conversion — `fromUnits` of one currency are worth
`toUnits` of another (`ExchangeRatio`, 4 USD = 333 INR for 83.25). Screens take and show what one unit is worth and
turn it into the ratio (`ratioOfRate` / `rateOfRatio` in commerce-mf `utils/exchangeRatio.ts`).

- **On documents**: a purchase order keeps its rate into its legal entity's currency and its rates from the supplier's
  other currencies (`purchase_orders.exchange_ratio`, `conversion_ratios`); a supplier invoice keeps its own
  (`supplier_billing.exchange_ratio`). A sales order and its checkout lines keep what the catalog's currency is worth
  in their store's legal entity's (`orders.exchange_ratio`, `checkout_lines.exchange_ratio`, the sales rate on the day
  the checkout starts, refused without one), and a customer invoice takes its order's (`customer_billing.exchange_ratio`).
- **Fixed exchange rate** (SAP's indicator, `purchase_orders.exchange_rate_fixed`): when set, goods receipts of the
  order are valued at the order's rate and an invoice at another rate is held; when not, each receipt takes the
  purchasing rate on the day it arrives and is refused without one. A posted receipt item keeps the rate it was valued
  at (`goods_receipt_items.exchange_ratio`), which invoice costing and self-invoices read. Amounts convert with `convertMinorAt` (amount × toUnits ÷ fromUnits, rounded
  once); rates compare with `sameExchangeRatio`. Never multiply by a rate.
- **Organization rates** (feature **Exchange Rates**): `exchange_rate_types` (two-way or as entered only; an optional
  reference currency every rate is kept against), `exchange_rates` (type, pair, ratio, `valid_from` — it holds until a
  later one starts, there is no end date) and `exchange_rate_settings` (the rate type purchasing, sales, invoices
  and customs each convert at; the organization's first type fills all four). There are no spreads, per-pair ratios or quotation
  settings: each type's rates are entered directly and a ratio reads both ways exactly.
- **Forms start from it**: every rate field on a purchasing or invoice form starts from the rate in force on the
  document's date (`useProposedExchangeRate(s)` → `GET commerce-api/select-api/exchange-ratio`) until another is typed;
  the document still keeps its own rate.
- **Looking a rate up**: `ExchangeRatesDomainService.findRatio(usage, from, to, onDate)` → the latest rates that have
  started, read by `resolveExchangeRatio` (as entered, the other way round for a two-way type, or through the
  reference currency). All of it is in `db/schema/exchange-ratio.ts` — never re-implement it.

## Properties (what describes an offering)

One organization list (commerce-service `properties`, feature **Properties** in the Products app): Size, Brand,
Weight are all properties, each with a type — Text, Number (optionally in a measure), Boolean, Date or
Value list. There are no per-offering dimensions or attributes and no templates. It follows SAP's classification.

- **Only a value list's entries are shared.** `property_values` holds them; offerings and variants point to an entry
  (`value_id`), so a rename reaches everything. Every other value sits on the offering's or variant's own row
  (`offering_property_values`, `offering_variant_property_values`): text, a number with its unit (`uom_id`) and its
  size in the measure's main unit, a boolean, a date. Nothing stores a unit's symbol or a formatted "1 kg".
- **A number property may offer numbers to pick from** (`property_allowed_numbers`, `properties.allows_other_values`
  = SAP's additional values). Picking copies the number and unit onto the row; the list is checked at entry only, so
  changing it later changes no offering or variant.
- **Held values in code** are `HeldPropertyValue`; `heldValueRow` / `heldValueOf` / `heldValueKey` /
  `heldValueLabelSql` / `sameHeldValueSql` in `db/schema/offering-properties.ts` are the only definitions.
  `PropertiesDomainService.holdValues` checks what was entered against the property and returns them.
- **An offering's properties** = those of its category and every category above it (`category_properties`, ltree) plus
  those chosen on it (`offering_properties`). Never stored per offering; values of a property that stops applying stay
  stored and are not read.
- **Variant option** is a usage, not a table: `offering_properties.is_variant`. The offering holds every value the
  option comes in, each variant holds its own copy of one; a combination names the offering's rows. A variant's code
  takes a segment per option (`heldValueCodeSegment`: the entry's code, `1-5kg`, `yes`, the date) when it is created
  and keeps it. Text and several-values properties cannot make variants.
- **A describing value** sits on the offering and reaches its variants; a variant holds its own only to differ.
- **Cached on the variant**: `offering_variants.properties` (`VariantProperty[]`, each value with a `key`, a `label`
  and its typed fields) is all the storefront reads — listings, typed filters (values, number and date ranges) and a
  product page's variant options. `variantPropertiesSql()` is its only builder. Rebuild it after any write that
  changes what a variant shows (`OfferingVariantsDomainService.refreshFacetsOfOffering` / `refreshFacetsShowing` /
  `refreshFacetsUnderCategory` / `refreshFacetsUsingUnit` after a unit is renamed) — the API-layer services do,
  since domain modules never call each other.
- Pickers: `PropertySelector`, `PropertyValueSelector` and `PropertyAllowedNumberSelector` (`propertyId`),
  `UomMeasureSelector` (picking a standard measure adds its main unit).

## Conventions

See `.claude/rules/` for detailed pattern documentation:
- `swagger-docs.md` — API controller Swagger docs pattern
- `error-handling.md` — RFC 9457 exception patterns
- `auth-architecture.md` — Auth system facts, session types, `@RequireSession`
- `backend-controller.md` — Controller thin layer rules
- `backend-api-shape.md` — microservice APIs: one service method per controller method, read together, every check an `if` and `throw` in the method, short transaction for the writes, nothing read back; only errors are shared functions
- `testing.md` — which test to write, where and how; call APIs by name on real databases; a failing test stops the deploy
- `backend-service.md` — Service business logic rules
- `method-order.md` — Controller/service method order: create → update → update-related → findById → table → other finds → delete
- `backend-repository.md` — Repository data access rules
- `select-queries.md` — select endpoints: allow-lists for value/label/description/groupId/additionals/sort (unknown keys are a 400), computed additionals, modes (one endpoint, a DTO per mode)
- `backend-dto.md` — DTO organization (request/response/entity)
- `db-schema.md` — Drizzle schema + RLS policy conventions (the `@vritti/workspace-scope` lib in `libs/workspace-scope`, no hardcoded table/column names, migration rules)
- `backend-module-structure.md` — module folder split + dependency direction (domain owns its boundary DTOs; API layer imports them downward; domain NEVER imports up from an API layer)
- `gateway-conventions.md` — core-server commerce gateway: flat feature folders, NO per-feature modules (every controller in `CommerceGatewayModule`, every service in `CommerceGatewayServicesModule`), lists grouped by workspace scope (org → le → so → po → site → select → domain)
- `frontend-conventions.md` — Frontend patterns and component usage
- `side-panel-layout.md` — when to use `PageContent` (only a list beside its details; a lone table never), its modes, who loads what, search on the server, error and empty states
- `frontend-hook.md` — TanStack Query hook conventions
- `frontend-service.md` — Axios service conventions
- `value-formatting.md` — DetailField / DataTable cells / useFormatters for dates, currency, numbers, addresses
- `address-standard.md` — one `Address` shape in a role-named jsonb column; `requireAddress` / `zodAddressField` on writes; `type="address"` / `addressText` to show
- `money-handling.md` — money as `bigint` minor units + `{currency,value}` wire shape; never `Number(majorToMinor(...))`
- `select-filter-conventions.md` — app-local selectors on the quantum-ui selector toolkit: source union + field map mirroring the server, defaults a usage can replace (keys + rendering), `mode` sent to the server, named inputs instead of `params`
- `pluralize.md` — use `pluralize` from `@vritti/quantum-ui/pluralize`; never hand-roll `${n === 1 ? '' : 's'}`
- `comment-style.md` — Comment style rules
- `export-conventions.md` — Export patterns
- `code-conventions.md` — Canonical entity `code` format (IsCode / codeCheck / zodCodeField)
- `permission-gating.md` — Frontend RBAC gating (permission codes, PermissionGate, `permission`/`showWarning` props, self-gated table hooks)
- `activity-log.md` — activity log: the `libs/commerce-activities` contract, recording, per-feature gateway routes, web entry mappers, the add-a-feature checklist

---

## core-app (React Native)

`apps/core-app/` is a bare React Native app (NOT Expo). It is the mobile host shell that
loads micro-apps over Module Federation.

- Bundler: `@callstack/repack` (rspack). Native modules: `react-native-nitro-modules`.
- UI: `@vritti/quantum-ui-native` — **subpath exports only** (linked from `../quantum-ui-native`).
- Styling: NativeWind v4 (`className` Tailwind). Navigation: React Navigation + `PushNavigator`.
- State: TanStack Query. Forms: react-hook-form + zod.

### Commands

```bash
pnpm dev:app:dev1                                  # Metro for core-app (:8081) on dev1-local (dev:app:apw1 for apw1)
pnpm dev:app:ios                                   # run iOS
pnpm dev:app:android                               # run Android
npx tsc --noEmit -p apps/core-app/tsconfig.json    # typecheck core-app only
```

In development the app reaches the local core-server through Metro: it calls `http://<this computer>:8081/core-api/<organization>/…`
and the proxy in `rspack.host.config.mjs` passes that on to `API_BASE_URL` at the organization's own address. Phone,
simulator and emulator need nothing else, for any organization; a phone has to be on the same Wi-Fi.

> Note: the root `pnpm typecheck` runs every project (`nx run-many --all`). core-app has
> no nx `typecheck` target, so scope to the tsconfig above. PostToolUse hooks run this
> automatically after editing files under `apps/core-app/`.

### Convention files (auto-loaded for `apps/core-app/src/**`)

These live in `.claude/rules/` with `paths:` frontmatter, so the harness loads them
automatically when you work in core-app:
- `native-conventions.md` — imports, colors, navigation, text, forms
- `native-hook.md` — TanStack Query hook patterns
- `native-screen.md` — screen structure, route registration, file layout
- `native-service.md` — axios service patterns
- `native-storage.md` — Keychain (secrets) vs MMKV (non-secret prefs) split

### Top rules (full detail in `.claude/rules/native-conventions.md`)

1. SUBPATH imports ONLY: `@vritti/quantum-ui-native/Button` — NEVER barrel `@vritti/quantum-ui-native`
2. NEVER hardcode colors — use `className` semantic tokens (`bg-card`, `text-muted-foreground`) or `getTheme()` (`'transparent'` is the only allowed literal)
3. FlatList → `FlashList`; ActivityIndicator → `Spinner`; Pressable/TouchableOpacity → `Button`; raw RN `Text` → `@vritti/quantum-ui-native/Text`
4. Services: NO async/await — return `.then()` chains. Import axios from `@vritti/quantum-ui-native/utils`
5. Hooks: use `AxiosError` not `Error`; `export function` not `export const`; direct `mutationFn`/`queryFn` reference
6. Screens: wrap in `ScreenContainer`; forms in a `form/` subdirectory; screens call hooks, never services directly
7. Storage: secrets (tokens, base URL) → Keychain adapter; non-secret prefs → MMKV, but only via `src/host/config/storage.ts` (never import `react-native-mmkv` elsewhere)

### getTheme()

- Takes NO parameters — reads Appearance internally.
- NEVER memoize with an `isDark` dependency. To memoize, use `useColorScheme()` as the dependency.

### Known Bugs — DO NOT REPEAT

<!-- Add every recurring core-app mistake here. -->
- Barrel imports from `@vritti/quantum-ui-native` defeat tree-shaking and bloat the bundle
- `getTheme(isDark ? 'dark' : 'light')` — the param was removed; it takes no args
- `useMemo(() => getTheme(), [isDark])` — isDark is not what getTheme reads
- Hardcoded hex/rgb/hsl colors break dark mode entirely; `bg-gray-100`/`text-gray-500` instead of semantic tokens
- Untyped `usePushNavigator()` — always pass the route type generic
- Defining interfaces inside service files — types go in `types/`
- async/await in services — use `.then()` chains
- `export const` for hooks/services — use `export function`
- Screen component directly containing form JSX — forms belong in a `form/` subdirectory
- Screen calling services directly — screens call hooks, hooks call services
- Bare string child in `<Button>` (e.g. `<Button>Save</Button>`) — Button renders children raw in a View → "Text strings must be rendered within a `<Text>`"; pass a `<Text>` child

### Architecture

```
apps/core-app/src/host/
├── screens/<feature>/
│   ├── <Feature>Screen.tsx          ← main screen (ScreenContainer wrapper)
│   ├── form/<Feature>Form.tsx       ← form component (receives form + onSubmit props)
│   └── components/<Reusable>.tsx    ← screen-local components
├── hooks/<domain>/                  ← TanStack Query wrappers around services
├── services/<domain>/               ← pure axios functions, no React
├── schemas/<domain>/<screen>.ts     ← zod schemas + inferred types
├── types/<domain>.ts                ← shared TypeScript interfaces
└── routes/<feature>/                ← PushScreenConfig array + route type union
```
