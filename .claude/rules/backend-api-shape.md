---
description: The shape every microservice API takes — reads, checks, short transaction — and where its code goes
paths:
  - "apps/microservices/*/src/**/*.ts"
---

# The Shape of a Microservice API

One API is one method in the API layer, read from top to bottom. Where another backend rule differs, this one wins for
microservices. APIs move to this shape one area at a time; a new API is written this way from the start.

```typescript
async create({ name, mainUnit }: CreateUomMeasureDto): Promise<CreateResponseDto<UomMeasureDto>> {
  // Read what the checks need, together
  const [sameName, sameSymbol] = await Promise.all([
    this.db.query.uomMeasures.findFirst({ where: { name } }),
    this.db.query.uom.findFirst({ where: { symbol: mainUnit.symbol } }),
  ]);
  // Check: plain functions, no queries
  assertMeasureNameFree(name, sameName);
  assertUnitFree(mainUnit, sameSymbol);
  // Save, in a short transaction
  return this.database.runInTransaction(async () => {
    const [measure] = await this.db.insert(uomMeasures).values({ name }).returning();
    const [unit] = await this.db.insert(uom).values({ ...mainUnit, measureId: measure.id }).returning();
    await this.activities.record(uomDimensionActivitySubject(measure.id), { … });
    return { success: true, message: `Measure "${name}" added.`, data: UomMeasureDto.fromOwn(measure, { … }) };
  });
}
```

`this.db` is a **getter** over the service's typed client, never a value kept in a `const`: inside a transaction it
returns the transaction's connection, and a client captured before it does not.

## Reads

- Read each thing **once**, before the transaction, with `Promise.all` for reads that don't need each other.
- Load related rows with one query (`with: { measure: true }`, or a join), never a query per relation.
- **Never query inside a loop**: collect the ids, read them with `inArray`, and match them in a `Map`.
- **Never read back what was just written**: `insert`, `update` and `delete` return their rows through `.returning()`.
- Pass the row, not its id, to whatever needs it next.
- Read inside the transaction only when the row must be locked (`for update`) or the check depends on the write.

## Transactions

| The API | Do |
|---|---|
| Only reads, or makes one write | No transaction |
| Makes two or more writes, or a write and its activity | `runInTransaction` around the writes only |
| Calls another service, sends an email, works on a file | Before or after the transaction, never inside it |

Use `runInTransaction`, never Drizzle's own `db.transaction()`: ours sets the workspace the access rules read.

## Where code goes

| Folder | Holds |
|---|---|
| `<workspace>/<feature>/` | Actions only that workspace has |
| `actions/<subject>/` | Actions several workspaces share, with the same steps |
| `domain/<name>/rules/` | Checks and calculations as plain functions: no database, no injection |
| `domain/<name>/services/` | Writes several actions share (stock, stock value, adding a standard unit) |
| `domain/<name>/repositories/` | Big or shared queries: tables, pickers, reports |

- A simple find, insert, update or delete is written in the action. It needs no repository method, and no domain method
  that only passes it on.
- **A workspace folder never imports another workspace's service.** What both need goes to `actions/`.
- **`actions/`** may use several domain modules and never imports from a workspace folder. It takes what differs as
  arguments and never decides by which workspace is asking: the caller checks who may do it. When the steps themselves
  differ, each workspace keeps its own action and they share rules and domain writes.
- Domain modules still never import each other: combining them is the API layer's or `actions/`' work.

## Rewriting an existing API

1. Note what it does today: checks, errors, response, activity, and its queries.
2. Remove it when nothing calls it.
3. Test today's behaviour on a real database first, with the number of queries.
4. Rewrite it. Its command, payload, response and error messages stay the same.
5. The same tests pass, with no more queries than before.

A behaviour that looks wrong is reported, never changed silently.
