---
description: Activity log — recording what was done to a record and by whom, and showing it as a record tab, a feature page and My Activity
paths:
  - "src/**/*.{ts,tsx}"
  - "libs/commerce-activities/**/*.ts"
  - "apps/microservices/commerce-service/src/**/*.ts"
  - "apps/web-mfs/commerce-mf/src/**/*.{ts,tsx}"
  - "apps/micro-apps/commerce-ma/src/**/*.{ts,tsx}"
---

# Activity Log

Every service keeps ONE `activities` table (commerce: `commerce.activities`), built from `@vritti/platform/activity/server`.
An activity is "`<actor>` did `<action>` to `<record>`": the actor (a user on WEB / MOBILE / AI, an app on GRAPHQL / HTTP,
or the system), the record's type, id and **name as it was then**, its owner columns, the action, its params and the
fields it changed. Rows outlive their record — a delete is recorded **before** the delete.

## One contract: `libs/commerce-activities`

`@vritti/commerce-activities` (built like `commerce-permissions`, shared by commerce-service, core-server and commerce-mf)
is the ONLY place a record type, an action or a params shape is written. Never redeclare them in an app.

```
libs/commerce-activities/src/
├── subjects.ts   record types, features, feature of each type, feature labels, scopes, slugs (featureActivitySlug,
│                 USER_ACTIVITY_SLUG), CommerceActivitySubject, isCommerceActivitySubjectType
├── registry.ts   CommerceActivityParamsBySubject (type → params-by-action), CommerceActivityEntryOf<T>,
│                 CommerceActivityOf<T>, CommerceActivityParamsByAction, CommerceActivity
├── <feature>.ts  per feature: <TYPE>_ACTIVITY_ACTIONS + <Type>ActivityActionValues, <Type>ActivityParamsByAction,
│                 <Type>ActivityEntry, <type>ActivitySubject(id)
└── index.ts      export * from each file
```

Rebuild after edits: `pnpm --filter @vritti/commerce-activities build` (part of `pnpm build:libs`, the Dockerfiles of
core-server and commerce-service, and nx `^build` for commerce-mf).

## Rules

- **Actions** are `'<record type in snake_case>.<verb in past tense>'` (`purchase.items_added`, `uom.turned_on`)
  — the platform's check constraint refuses an action that doesn't start with its record type. Use the `…Values` const,
  never a string literal.
- **Params** carry what the message needs and nothing the record can be asked for later; references are `ActivityRef`
  (`{ id, name }` as named then), quantities `ActivityQuantityRef`. An edit records `changes` (from `changesBetween`)
  with `params: {}`. Never store rendered text.
- **Record in the write's transaction**, one activity per user action, through `ActivitiesDomainService.record(subject,
  entry)` / `recordMany([...])` with the lib's `<type>ActivitySubject(id)`. The actor comes from the request
  (`NatsActivityActorInterceptor`) — never pass headers; pass `SYSTEM_ACTIVITY_ACTOR` only for a step that follows from
  a change but isn't the caller's.
- **Never add a `recordX` method** to `ActivitiesDomainService` — `record` is typed by the subject: the entry must be an
  action of that record type.
- Reads never filter by hand: a record feed is `findPage({ subjectType, subjectId })`, a feature page
  `findFeaturePage({ feature })`, My Activity `findUserPage({ actorId })` — the platform service, RLS on the row's own
  owner columns, and the saved context (jump point `createdAt lt …`, feature filter) do the rest.
- **Saved state is context state**, not table state: the web `ActivityTab` saves through `useContextState({ slug })`,
  the gateway reads `contextStateService.getContextState(userId, slug)`. Slugs come from the lib
  (`activitySlug('commerce-<scope>', subject)` for a record, `featureActivitySlug(scope, feature)`, `USER_ACTIVITY_SLUG`).
  Compact / Detailed is a browser preference (`useActivityFeedDensity`), Detailed by default.

## Adding activity to a feature — the checklist

| # | Layer | What |
|---|---|---|
| 1 | lib | `libs/commerce-activities/src/<feature>.ts`: actions, params, entry type, subject helper. Add the type to `COMMERCE_ACTIVITY_SUBJECT_TYPES`, its feature to `COMMERCE_ACTIVITY_FEATURES` / `COMMERCE_ACTIVITY_FEATURE_OF_SUBJECT` / `COMMERCE_ACTIVITY_FEATURE_LABELS`, and its params to `CommerceActivityParamsBySubject` + `CommerceActivityParamsByAction`. Rebuild. |
| 2 | commerce schema | `db/schema/activities.ts` `activitySubjects`: `table`, `id`, `name` (SQL of the name to keep), `scope` (owner columns), `feature`, `ownerIs`. The enum takes the lib's list. Generate the migration (enum value + regenerated activity policies); apply only with approval. |
| 3 | commerce services | Record at every write (`create` / `changed` with `changes` / domain verbs / `deleted` before the delete). Unit-test the `record` call. |
| 4 | permission | `<feature>.activity.view` in `libs/commerce-permissions` (`activity: { view }`) + catalog via the admin MCP (`dependsOn: [view]`, unlocked, granted, snapshot). |
| 5 | gateway | **Per-feature routes** on the feature's own controller, gated by its own code — record tab `GET :id/activities` + `GET :id/activities/calendar`; feature page `GET activities` + `GET activities/calendar` — each delegating to `ActivitiesGatewayService` (`findPage` / `findCalendar` with `<type>ActivitySubject(id)`, or `findFeaturePage` / `findFeatureCalendar` with `CommerceActivityFeatureValues.X`). Docs in the feature's `docs/` file. |
| 6 | web entry | `commerce-mf/src/components/activity/entries/<feature>.tsx`: `<type>ActivityEntry(activity: CommerceActivityOf<'TYPE'>)` returning `{ icon, tone, message, details }`; register it in `entries/index.ts` `ACTIVITY_ENTRIES` (the map is typed over every record type — a missing mapper doesn't compile). |
| 7 | live updates | The permission that shows the record in `COMMERCE_ACTIVITY_VIEW_OF_SUBJECT` (lib); the tables it can write in `TABLES_OF` (`commerce-mf/src/hooks/shared/record-changes.ts`); on mobile, the queries that show it in `registerRecordQueries` in the feature's `cache.ts`. See **Live updates**. |
| 8 | web surfaces | Record tab: `<ActivityTab feedPath={`${path}/activities`} slug={activitySlug(…)} entryOf={<type>ActivityEntry} …/>` gated by the permission. Feature activity: `<FeatureActivity feedPath slug={featureActivitySlug(scope, feature)} …/>` given to the page's `PageHeader activity={{ title, description, permission, content }}`, which opens it in a drawer — never a route of its own. |

My Activity (`GET /account/activities/commerce`) and its feature filter pick the new feature up from the lib — nothing to
add there.

## Live updates

Recording an activity is also what tells other people's screens. `ActivityLogService.recordMany` broadcasts
`records-changed` once the transaction commits (never on a rollback), and core-server passes it on over `/auth/status`.
So a write that records no activity updates nobody else's screen.

- **Who is told**: every open session of the organization whose user may view that type of record in a workspace the
  record belongs to (`record-access.ts`), except the session that made the change.
- **What is sent**: each record's type and id, never its data. The app reads again through the API, which checks access.
- **Web**: `invalidateWrites` of the type's tables. **Mobile**: the registered queries that are on screen; a screen
  opened later reads for itself.
- **After a dropped connection** both apps read what is on screen once, as what happened meanwhile was not heard.
- **Wire it when you add or change any of these** (`apps/core-server/src/live-updates.spec.ts` fails on a query left out;
  it can't tell whether the right record types name it, so check that yourself):

  | You add | Do |
  |---|---|
  | A record type | The checklist above, row 7. `COMMERCE_ACTIVITY_VIEW_OF_SUBJECT` and `TABLES_OF` don't compile without it |
  | A write to a record with an activity log | Record the activity in its transaction, or nobody else is told |
  | A web query | Its key under every table it shows, in `READERS` of `commerce-mf/src/hooks/shared/invalidation.ts` |
  | A column showing another record (a unit, a tax class) | The query's key under that record's table too, by the narrowest key that holds it (`CATEGORY_ITEMS_KEY`, not `CATEGORIES_KEY`) |
  | A mobile query | `registerRecordQueries` in the feature's `cache.ts`, under every record type it shows |

- A save in the app itself doesn't wait for this: web saves invalidate, mobile saves return what they changed.

## Never

- Redeclare an action list, params type, feature list or slug in an app (they drifted when they were copied).
- A `recordX` method per record type, or a dispatcher keyed on the action's prefix (dispatch on `activity.subject.type`).
- A generic gateway route that resolves the permission from the URL — routes gate on their own feature's code.
- Table state for a feed, or density saved on the server.
