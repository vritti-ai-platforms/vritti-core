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
    this.measuresRepository.query.findFirst({
      columns: { name: true },
      where: { RAW: (measure) => sql`lower(${measure.name}) = lower(${name})` },
    }),
    this.unitsRepository.query.findFirst({ columns: { name: true }, where: { symbol: mainUnit.symbol } }),
  ]);
  // Check: plain functions, no queries
  assertMeasureNameFree(name, sameName);
  assertUnitFree(mainUnit, sameSymbol);
  // Save, in a short transaction
  return this.database.runInTransaction(async () => {
    const measure = await this.measuresRepository.create({ name });
    const unit = await this.unitsRepository.create({ ...mainUnit, measureId: measure.id });
    await this.activitiesService.recordMany([ … ]);
    return { success: true, message: `Measure "${name}" added.`, data: UomMeasureDto.fromOwn(measure, { … }) };
  });
}
```

An action reaches the database through repositories only, never `this.db` or `drizzleClient`:

| Need | Use |
|---|---|
| Find a row, or rows with their related ones | `repository.query.findFirst` / `findMany` |
| Save, change or delete a row | `repository.create`, `update`, `delete`: each returns the row |
| Save many rows | `repository.createMany(rows)`: one statement, returns the rows, nothing for an empty list |
| Change or delete many rows | `repository.updateMany(condition, data)`, `deleteMany(condition)`: each returns `{ count }` |
| A big or shared query | A named repository method |

`repository.query` is Drizzle's relational query (v2) of the repository's own table, with typed columns and relations. It
needs the service's `relations.ts` to declare `DrizzleSchema`, as commerce's does. Name the `columns` the action needs.
A condition with no operator goes in `RAW`, through the table it is given. `ilike` reads `%` and `_` as wildcards, so
compare text without its capitals as `lower(…) = lower(…)`. A domain service never extends a repository: its checked
`update` would replace the plain one.

## Reads

- Read each thing **once**, before the transaction, with `Promise.all` for reads that don't need each other.
- Load related rows with one query (`with: { measure: true }`, or a join), never a query per relation.
- **Never query inside a loop**: collect the ids, read them with `inArray`, and match them in a `Map`.
- **Never read back what was just written**: `insert`, `update` and `delete` return their rows through `.returning()`.
- Pass the row, not its id, to whatever needs it next.
- Where an organization has only a few dozen rows, read them once and let the rules look through them
  (`OrgUomService.readOrganization`), instead of one query for each question.
- Read inside the transaction only when the row must be locked (`for update`) or the check depends on the write.

## Transactions

| The API | Do |
|---|---|
| Only reads, or makes one write | No transaction |
| Makes two or more writes, or a write and its activity | `runInTransaction` around the writes only |
| Calls another service, sends an email, works on a file | Before or after the transaction, never inside it |

Use `PrimaryDatabaseService.runInTransaction`, never Drizzle's own `db.transaction()`: ours sets the workspace the access rules read.
Several activities of one action go in one `recordMany`.

## Where code goes

| Folder | Holds |
|---|---|
| `<workspace>/<feature>/` | Actions only that workspace has |
| `actions/<subject>/` | Actions several workspaces share, with the same steps |
| `domain/<name>/rules/` | Checks and calculations as plain functions: no database, no injection |
| `domain/<name>/services/` | Only writes that actions of several features make, with rules none may skip (stock, stock value) |
| `domain/<name>/repositories/` | Big or shared queries: tables, pickers, reports |

- A simple find or write is a repository call in the action. It needs no method of its own on the repository, and no
  domain method that only passes it on.
- **A workspace folder never imports another workspace's service.** What both need goes to `actions/`.
- **`actions/`** may use several domain modules and never imports from a workspace folder. It takes what differs as
  arguments and never decides by which workspace is asking: the caller checks who may do it. When the steps themselves
  differ, each workspace keeps its own action and they share rules and domain writes.
- There is one service layer: a domain has a service only for such shared writes, never to pass calls on.
  `organization/uom` is the example to copy.
- Domain modules still never import each other: combining them is the API layer's or `actions/`' work.

## Tests

Every API has tests on a real database, with one naming its statements and trips — see `testing.md`.

## Rewriting an existing API

1. Note what it does today: checks, errors, response, activity, and its queries.
2. Remove it when nothing calls it.
3. Test today's behaviour on a real database first, with the number of queries.
4. Rewrite it. Its command, payload, response and error messages stay the same.
5. The same tests pass, with no more queries than before.

A behaviour that looks wrong is reported, never changed silently.
