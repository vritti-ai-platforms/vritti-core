---
description: Backend repository layer conventions
paths:
  - "apps/core-server/src/**/*.repository.ts"
  - "apps/microservices/*/src/**/*.repository.ts"
---

# Backend Repository Files

Repositories extend `PrimaryBaseRepository` from `@vritti/api-sdk`. In core-server they handle all database access. In a
microservice they hold only big or shared queries (tables, pickers, reports); a simple find or write is in the action
itself — see `backend-api-shape.md`.

## Pattern

```typescript
@Injectable()
export class SessionRepository extends PrimaryBaseRepository<typeof sessions> {
  constructor(database: PrimaryDatabaseService) {
    super(database, sessions);
  }

  // Custom query methods below
  // Base methods inherited: create(), findById(), update(), delete(), findMany(), findOne()
}
```

## Drizzle ORM conventions

- Use Drizzle operators for custom conditions: `eq`, `and`, `or`, `inArray` from `@vritti/api-sdk/drizzle-orm`
- Use object-based queries for relational data: `{ where: { field: value }, with: { relation: true } }`
- `sql` fragments are allowed for aggregates, scalar subqueries and computed columns. What is NOT
  allowed is a hardcoded schema-qualified table name inside one — interpolate the table object
  (`from ${goodsReceiptLines}`, it carries its own schema), never `commerce.<table>` as text.

## Select queries

`findForSelect` configs declare an allow-list for every field a caller can shape — value, label, description,
groupId, additionals and sort — and spread `selectPageOptions(query)` for the caller's keys. See `select-queries.md`.

## Do not reimplement a base method

`PrimaryBaseRepository` already provides `create`, `findById`, `findOne`, `findMany`,
`findAllAndCount`, `update`, `updateMany`, `delete`, `deleteMany`, `count`, `exists`, `transaction`
and `findForSelect`. A wrapper that only forwards to `this.db.insert(...).values(data).returning()`
is the base `create()` written again by hand — delete it and call the base.

```typescript
// WRONG — this is create()
async insertProperty(data: NewOfferingProperty): Promise<OfferingProperty> {
  const [row] = await this.db.insert(offeringProperties).values(data).returning();
  return row;
}

// CORRECT
await this.repository.create(data);
```

Inside `transaction(fn)` the callback's writes already run in the transaction — `this.db` resolves
to the pinned transaction via AsyncLocalStorage, so nothing needs a `tx` parameter threaded through.

## One query per action: fold child scalars into the parent select

A scalar derived from a child table belongs in the parent's `selection()` as a subquery, **not** in
a follow-up query. Extract the select shape into a `private selection()` so `findAll`,
`findForTable` and `findById` cannot drift apart.

```typescript
private selection() {
  return {
    ...getColumns(offerings),
    isOwned: ownedByWorkspaceExpression(),
    propertyCount: this.db.$count(offeringProperties, eq(offeringProperties.offeringId, offerings.id)),
    variantCount: this.db.$count(offeringVariants, eq(offeringVariants.offeringId, offerings.id)),
    variantsWithoutBom: this.db.$count(
      offeringVariants,
      and(
        eq(offeringVariants.offeringId, offerings.id),
        notExists(this.db.select({ one: sql`1` }).from(offeringBom)
          .where(eq(offeringBom.variantId, offeringVariants.id))),
      ),
    ),
  };
}

async findById(id: string) {
  const [row] = await this.db.select(this.selection()).from(offerings).where(eq(offerings.id, id)).limit(1);
  return row;
}
```

A child **collection** is different — that stays a batch-Map method keyed by parent id
(`findValuesByTemplateIds`), which is already one query. Do not convert those.

Correlated subqueries run per returned row. At normal page sizes with the FK indexes present this
beats a separate grouped aggregate. Re-measure before assuming it holds for a very large page.
A correlated subquery in the **where** is different: it runs for every row the filter checks, not
just the page — read it once per row through a lateral join, and keep it out of repeated `CASE`
branches (each branch runs it again).

## Table totals: `countMode`

`findAllAndCount` totals a page with a second `count(*)` query beside it by default. Keep that
default — on a plain table the page reads ~20 index entries and the count scans only an index, while
`count(*) over ()` has to read every matching row first (measured ~10× slower on `inventory_items`).

Pass `countMode: 'window'` only when the filter is expensive (per-row subqueries) **and the page
cannot stop early** — it is sorted by a computed column, so it reads every match just like the count.
Where the page walks an index in order and stops after its rows, the separate count runs alongside it
and wins: the purchase candidates (stock-status filter, sorted by name) measured ~125 ms separate vs
~175 ms window. The window mode counts on its own only for a page past the end. Measure with
`EXPLAIN ANALYZE` before and after switching a table.

## Report conflicts in one query — never catch 23505

```typescript
// WRONG — insert, catch the unique violation, guess which key it was
try { return await this.create(data); }
catch (e) { if (e.code === '23505') throw new ConflictException(...); throw e; }

// CORRECT — one pass that reports every key independently
async findConflicts(name: string, code: string): Promise<{ nameTaken: boolean; codeTaken: boolean }> {
  const nameMatch = sql`lower(${offerings.name}) = lower(${name}) and ${ownedByWorkspaceExpression()}`;
  const codeMatch = sql`${offerings.code} = ${code}`;
  const [row] = await this.db
    .select({
      nameTaken: sql<boolean>`coalesce(bool_or(${nameMatch}), false)`,
      codeTaken: sql<boolean>`coalesce(bool_or(${codeMatch}), false)`,
    })
    .from(offerings)
    .where(or(nameMatch, codeMatch));
  return row ?? { nameTaken: false, codeTaken: false };
}
```

`bool_or` rather than a row lookup, because one row can collide on both keys. Note the two keys have
different scopes — name is unique per OWNER, code per ORGANIZATION — so they cannot share a
predicate. The database still has the final say on any key whose conflicting row is out of reach.

## Naming

- The lookup by primary key is `findById` — never `findByOwned`, `findOwnedById`, `getById`.
- Plural by key list is `findByIds`. Do **not** call it `findMany` — that collides with the base
  method's signature and fails to compile.
- Cross-table reads live in the repository of the domain that needs them. A domain module never
  injects another domain's repository or module (`domain-modules-no-cross-import`).

## Type exports

```typescript
type User = typeof users.$inferSelect;
type NewUser = typeof users.$inferInsert;
```

## No business logic in repositories

```typescript
// WRONG — validation in repository
async create(data: NewUser) {
  if (!data.email) throw new BadRequestException('Email required');
  return super.create(data);
}

// CORRECT — repository does data access only
async create(data: NewUser) {
  return super.create(data);
}
```

Validation belongs in the service layer.
