---
description: Which test to write, where it goes, how it is written, and how the tests stop a deploy
paths:
  - "apps/**/*.spec.ts"
  - "apps/**/*.db-spec.ts"
  - "apps/**/*.test.tsx"
  - "apps/microservices/*/src/**/*.ts"
  - "apps/microservices/*/test/**"
  - "e2e/**"
---

# Testing

A test calls our software the way its user does, on real databases, so the code inside can be rewritten without touching
a test.

| Kind | Where | Starts at | Checks | Run |
|---|---|---|---|---|
| **Service** (most) | `<feature>/tests/*.db-spec.ts` in the microservice | The message (`org.uom.create`) | What an API answers, stores, records and refuses; its queries | `pnpm test:db` |
| **API** | `e2e/core-server-e2e/src/*.e2e-spec.ts` | An HTTP request to core-server | Each route and GraphQL operation works for a user holding only its permission | `pnpm test:api` |
| **Browser** (few) | `e2e/core-web-e2e/src/<feature>/*.browser-spec.ts` | A person's browser, signed in | What people do on a screen, from the first click to what they see | `pnpm test:web` |
| **Rules** (few) | `*.spec.ts` beside the function | A plain function | A calculation with more cases than are worth a database each | `pnpm test` |

Each thing is checked once: a rule in a service test, never again in an API or browser test.

## How a test is written

```typescript
const commerce = startCommerce(OrgUomModule);
let org: TestOrganization;
beforeEach(() => {
  org = commerce.newOrganization();
});

it('refuses a unit an item is stocked in', async () => {
  const id = await addStandard(org, 'KGM');
  await org.has.item({ name: 'Rice', uomId: id });

  const removing = org.call('org.uom.delete', { id });

  await expect(removing).toBeRefused({ label: 'Unit In Use' });
});
```

- Three steps, a blank line between them: what is there, the one call it is about, what must be true.
- **Call an API by its name**, never a service, repository or private method.
- **No SQL.** `org.has.…` stores what was there before; results are read back through our own APIs.
- A new organization for each test: nothing is shared, nothing needs cleaning up.
- **Never fake a repository, Drizzle or the database.** Fake only what is outside our system: a courier, a payment
  gateway, email.
- The name says what the user sees: "refuses a unit others are sized in, naming them".
- An API's tests cover: it works, what it records, each refusal with the field it shows on, nothing stored when it
  refuses, and a record that is another organization's.
- A bug gets a test that fails first, then the fix.

## Service tests

One file per API, named after it (`uom.create.db-spec.ts`); small ones of one record may share a file. Testcontainers
starts one Postgres for the run (Docker must be running), every migration runs once, and each file works on its own copy.

| In `test/` | |
|---|---|
| `startCommerce(…modules)` | Starts the modules with the app's own pipes, filters and interceptors (`configureApp`) |
| `org.call(api, payload)` | Calls an API; what it takes and answers is typed |
| `org.send(api, anything)` | The same with a payload the API must refuse as malformed |
| `org.has` (`factories/`) | Stores rows past the APIs' rules. Add a factory when a test needs a new kind of row |
| `org.activity(feature)` | The activity log of a feature, oldest first |
| `org.costOf(api, payload)` | The statements an API runs and how often it waits for the database |
| `expect(call).toBeRefused({ status, label, detail, field })` | Checks a refusal |

A feature's `<feature>.apis.ts` declares what its APIs take and answer (`interface CommerceApis`) and holds its sample
data. `<feature>.queries.db-spec.ts` names the cost of each API: raise a number only when the query is needed.

`organization/uom/tests/` is the example to copy.

## API tests

The run compiles core-server and commerce, and starts them with their own Postgres, NATS and Redis. A dev server and its
data are never touched. `organization.userWith(...codes)` adds a user holding exactly those permissions, who signs in on
the web (`user.web()`) or in the mobile app (`user.mobile()`).

- Every route and every GraphQL operation is a row of a table, tested once, by a user holding only its code: that proves
  the address, the input, the call to the microservice and that it asks for the right code.
- A refusal is the same machinery everywhere, so a feature tests it once on the web and once in the mobile app, never per
  route.
- A route with no permission at all is caught for the whole server by `apps/core-server/src/rbac/permissions-of-routes.spec.ts`
  (`pnpm test`). One that is open by design goes on its `OPEN_ON_PURPOSE` list; never add to `MISSING_A_PERMISSION`.
- GraphQL is sent with the mobile app's own documents (`commerce-ma/src/gql`), so a change that breaks the app fails.
- When it fails to start, read `node_modules/.e2e/server.log` of the server named.

`uom.e2e-spec.ts` is the example to copy.

## Browser tests

Playwright opens the web app and commerce's screens as a release builds them, on one address as in production, with the
servers and databases of the API tests. `signIn(user)` signs in through the page; `org.userWith(...codes)` makes the user.

- One test is one thing a person does: "adds, changes and removes a unit of the organization's own".
- Find things by what a person reads or a screen reader says (`getByRole('button', { name })`), never by a class or a
  test id. A thing that can't be found that way is a fault of the screen: fix the screen.
- A screen's words live in one helper (`units-page.ts`); what was there before is added through the API.
- Never wait for a time, and never retry a failing test: one that passes now and then has found a race.
- A feature's screen needs its entry in `SCREENS` (`e2e/core-server-e2e/src/support/catalog.ts`).
- What the browser showed: `pnpm --filter core-web-e2e exec playwright show-report node_modules/.e2e/report`.

`uom/units.browser-spec.ts` is the example to copy.

## Before a deploy

`build.yml` runs lint and all four kinds on every push to `main`, and every build waits for them. A failing test stops
the deploy: fix it, never skip it or add `|| true`.
