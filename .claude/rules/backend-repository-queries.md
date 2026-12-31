# Backend Repository Query Pattern

Repositories extend `PrimaryBaseRepository`, which provides two query interfaces:
- `query` - Drizzle's relational query of the repository's own table (`findFirst`, `findMany`), typed, and usable from outside
- `this.db` - Drizzle's query builder, inside the repository only

## Rule: Prefer this.query first, use this.db only when necessary

```typescript
// GOOD - Use this.query for simple equality lookups
async findByUserIdAndChannel(userId: string, channel: VerificationChannel): Promise<Verification | undefined> {
  return this.query.findFirst({
    where: { userId, channel },
  });
}

// GOOD - Use this.db for complex conditions
async isTargetVerifiedByOtherUser(target: string, excludeUserId?: string): Promise<boolean> {
  let condition = and(eq(verifications.target, target), eq(verifications.isVerified, true));

  if (excludeUserId) {
    condition = and(condition, ne(verifications.userId, excludeUserId));
  }

  const count = await this.db
    .select({ count: sql<number>`count(*)` })
    .from(verifications)
    .where(condition);

  return Number(count[0]?.count) > 0;
}

// GOOD - Use this.db for atomic SQL operations
async incrementAttempts(id: string): Promise<Verification> {
  const results = (await this.db
    .update(verifications)
    .set({
      attempts: sql`${verifications.attempts} + 1`,
    })
    .where(eq(verifications.id, id))
    .returning()) as Verification[];
  return results[0];
}
```

## When to use each

### Use this.query for:
- Simple equality lookups: `where: { field: value }`
- Multiple field equality: `where: { field1: value1, field2: value2 }`
- CRUD operations: `create()`, `update()`, `delete()`
- Basic queries without complex logic

### Use this.db for:
- Complex conditions: `ne()` (not equal), `or()`, `not()`, `gt()`, `lt()`
- SQL expressions: `sql\`${column} + 1\``
- Aggregations: `count()`, `sum()`, `avg()`, `max()`, `min()`
- Atomic operations: increment, decrement, bulk updates
- Custom joins and subqueries
- Queries requiring `returning()` with custom logic

## Benefits

- **Cleaner code** - `this.query` methods are more concise for simple cases
- **Type safety** - Both interfaces provide full TypeScript types
- **Consistency** - Use the simplest tool for the job
- **Performance** - No difference, both use Drizzle under the hood
