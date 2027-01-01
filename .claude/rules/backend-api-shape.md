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
  // Read
  const [sameName, sameSymbol] = await Promise.all([
    this.measuresRepository.query.findFirst({
      columns: { name: true },
      where: { RAW: (measure) => sql`lower(${measure.name}) = lower(${name})` },
    }),
    this.unitsRepository.query.findFirst({ columns: { name: true }, where: { symbol: mainUnit.symbol } }),
  ]);

  // Check
  if (sameName) throw measureNameInUseException(sameName.name);
  if (sameSymbol) throw symbolInUseException(mainUnit.symbol, sameSymbol.name);

  // Save
  return this.database.runInTransaction(async () => {
    const measure = await this.measuresRepository.create({ name });
    const unit = await this.unitsRepository.create({ ...mainUnit, measureId: measure.id });
    await this.activitiesService.recordMany([ … ]);
    return { success: true, message: `Measure "${name}" added.`, data: UomMeasureDto.fromOwn(measure, { … }) };
  });
}
```

## Written to be read

A developer opens the service, finds the method the controller calls, and reads it from top to bottom without opening
another file.

- **One service method per controller method**, in the same order, and **no private or static ones** (constants such as `FIELD_MAP` are fine).
- **Every check is an `if` and a `throw` in the method.** Never an `assertX(…)`, `requireX(…)`, `checkX(…)` or `planX(…)`:
  its name says that something is refused, not what or when.
- **Only building an error may be a function.** An error several methods throw is built in
  `domain/<name>/<name>.errors.ts` and named `…Exception`, so its wording is in one place. An error thrown once is written
  where it is thrown.
- **Different jobs are different methods**, never one that takes a `kind` and works out a plan for all of them:
  `createFromList`, `createInMeasure` and `createPackingUnit`, which the gateway picks from.
- **An API's saving stays in its own method**, never in a second service. When another feature saves something alike, each
  keeps its own lines.
- A long method is fine. Each step (read, each check, save) starts with a blank line and a short comment.
- Name things by what they are on the screen (`mainUnit`, `sameSymbol`), never by a word made up for the code (`plan`,
  `twin`, `needs`). An injected service ends in `Service`, a repository in `Repository`.
- **Never `let`.** Every value is a `const`, one per step (`keptMeasure`, then `savedMeasure = keptMeasure ?? created`). A
  method that needs `let` usually does two jobs: split it.
- In a `? :`, the case where something happens comes first: `symbol !== undefined ? find(symbol) : undefined`.
- A table reads like every other: `FIELD_MAP` and `SEARCH_FIELD_MAP` as constants on the service, `where` / `orderBy` /
  `limit` / `offset` built from `state` in the method, and the repository's `findForTable` given those. core-server reads
  the saved `state` from Redis (`TableStateService`); a microservice never does.
- A DTO is built by its `from…`.

```typescript
// WRONG: what is refused, and when, is in other files
assertSymbolFree(symbol, sameSymbol);
const unit = await this.requireUnit(id);

// CORRECT
if (sameSymbol) throw symbolInUseException(symbol, sameSymbol.name);
if (!unit) throw new NotFoundException('Unit of measure not found.');
```

## The database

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
- **Never read a whole table to look through it in code**, however few rows it has: the query names the rows the checks
  need (`UomDomainRepository.findLike`).
- Read inside the transaction only when the row must be locked (`for update`) or the check depends on the write.

## Transactions

| The API | Do |
|---|---|
| Only reads, or makes one write | No transaction |
| Makes two or more writes, or a write and its activity | `runInTransaction` around the writes only |
| Calls another service, sends an email, works on a file | Before or after the transaction, never inside it |

Use `PrimaryDatabaseService.runInTransaction`, never Drizzle's own `db.transaction()`: ours sets the workspace the access
rules read.
Several activities of one action go in one `recordMany`.

## Where code goes

| Folder | Holds |
|---|---|
| `<workspace>/<feature>/` | Actions only that workspace has |
| `actions/<subject>/` | Actions several workspaces share, with the same steps |
| `domain/<name>/rules/` | Calculations as plain functions (a size in its lowest terms), never checks |
| `domain/<name>/<name>.errors.ts` | The errors several actions throw, as `…Exception` functions |
| `domain/<name>/services/` | Only writes that actions of several features make, with rules none may skip (stock, stock value) |
| `domain/<name>/repositories/` | Big or shared queries: tables, pickers, reports |

- A simple find or write is a repository call in the action. It needs no method of its own on the repository, and no
  domain method that only passes it on.
- **A workspace folder never imports another workspace's service.** What both need goes to `actions/`.
- **`actions/`** may use several domain modules and never imports from a workspace folder. It takes what differs as
  arguments and never decides by which workspace is asking: the caller checks who may do it. When the steps themselves
  differ, each workspace keeps its own action and they share calculations, errors and domain writes.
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
6. Write its GraphQL resolvers for the mobile app (`graphql-resolver.md`): the gateway service the web route calls, the
   same `@RequireFeature` and `@RequirePermission`, each mutation returning what it changed, and a row in the area's API tests.

A behaviour that looks wrong is reported, never changed silently.
