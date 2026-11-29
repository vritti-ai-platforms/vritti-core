import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, ne } from '@vritti/api-sdk/drizzle-orm';
import {
  type FindForSelectConfig,
  type SelectAdditionalDefinitions,
  type SelectQueryResultOf,
} from '@vritti/api-sdk/select';
import { type CostCategory, type CostCategoryKind, CostCategoryKindValues, costCategories } from '@/db/schema';

@Injectable()
export class CostCategoriesDomainRepository extends PrimaryBaseRepository<typeof costCategories> {
  constructor(database: PrimaryDatabaseService) {
    super(database, costCategories);
  }

  // Paginated cost-category options for the selector dropdown; chargeOnly keeps the active ones that are not ITEM
  findForSelect<const TAllowed extends SelectAdditionalDefinitions = Record<never, never>>(
    config: FindForSelectConfig<TAllowed>,
    options?: { chargeOnly?: boolean },
  ): Promise<SelectQueryResultOf<TAllowed>> {
    return super.findForSelect({
      ...config,
      conditions: options?.chargeOnly
        ? [eq(costCategories.isActive, true), ne(costCategories.kind, CostCategoryKindValues.ITEM)]
        : undefined,
    });
  }

  // Lookup by `code` within an org. Used when the admin needs an exact-string match.
  async findByCode(code: string): Promise<CostCategory | undefined> {
    const rows = await this.db.select().from(costCategories).where(eq(costCategories.code, code)).limit(1);
    return rows[0] as CostCategory | undefined;
  }

  // Lookup by `kind`.
  async findByKind(kind: CostCategoryKind): Promise<CostCategory | undefined> {
    const rows = await this.db.select().from(costCategories).where(eq(costCategories.kind, kind)).limit(1);
    return rows[0] as CostCategory | undefined;
  }

  // Cost categories no longer have any referencing cost rows, so hard delete is always allowed.
  async countReferences(_id: string): Promise<{ costRows: number }> {
    return { costRows: 0 };
  }

  // Sets isActive=false without touching anything else.
  async setActive(id: string, isActive: boolean): Promise<CostCategory> {
    const [row] = await this.db
      .update(costCategories)
      .set({ isActive })
      .where(and(eq(costCategories.id, id)))
      .returning();
    return row as CostCategory;
  }
}
