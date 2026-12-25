import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, inArray, notInArray } from '@vritti/api-sdk/drizzle-orm';
import { divisions, salesOrganizationDivisions } from '@/db/schema';

export interface SalesOrganizationDivisionDetail {
  divisionId: string;
  divisionName: string;
  divisionCode: string;
}

@Injectable()
export class SalesOrganizationDivisionDomainRepository extends PrimaryBaseRepository<
  typeof salesOrganizationDivisions
> {
  constructor(database: PrimaryDatabaseService) {
    super(database, salesOrganizationDivisions);
  }

  // Lists the divisions a sales organization sells, in the divisions' display order
  async findBySalesOrg(salesOrganizationId: string): Promise<SalesOrganizationDivisionDetail[]> {
    return this.db
      .select({ divisionId: divisions.id, divisionName: divisions.name, divisionCode: divisions.code })
      .from(salesOrganizationDivisions)
      .innerJoin(divisions, eq(divisions.id, salesOrganizationDivisions.divisionId))
      .where(eq(salesOrganizationDivisions.salesOrganizationId, salesOrganizationId))
      .orderBy(asc(divisions.sortOrder), asc(divisions.name));
  }

  // Lists every division assignment of the organization's sales organizations
  async findByOrg(orgId: string): Promise<{ salesOrganizationId: string; divisionId: string }[]> {
    return this.db
      .select({
        salesOrganizationId: salesOrganizationDivisions.salesOrganizationId,
        divisionId: salesOrganizationDivisions.divisionId,
      })
      .from(salesOrganizationDivisions)
      .where(eq(salesOrganizationDivisions.organizationId, orgId));
  }

  // Finds the organization's divisions among the given ids
  async findDivisions(orgId: string, ids: string[]): Promise<{ id: string; name: string }[]> {
    if (ids.length === 0) return [];
    return this.db
      .select({ id: divisions.id, name: divisions.name })
      .from(divisions)
      .where(and(eq(divisions.organizationId, orgId), inArray(divisions.id, ids)));
  }

  // Whether a sales organization sells a division
  async sells(salesOrganizationId: string, divisionId: string): Promise<boolean> {
    const count = await this.db.$count(
      salesOrganizationDivisions,
      and(
        eq(salesOrganizationDivisions.salesOrganizationId, salesOrganizationId),
        eq(salesOrganizationDivisions.divisionId, divisionId),
      ),
    );
    return count > 0;
  }

  // Replaces the divisions a sales organization sells; none switches every one off
  async replace(orgId: string, salesOrganizationId: string, divisionIds: string[]): Promise<void> {
    if (divisionIds.length === 0) {
      await this.db
        .delete(salesOrganizationDivisions)
        .where(eq(salesOrganizationDivisions.salesOrganizationId, salesOrganizationId));
      return;
    }
    await this.db
      .delete(salesOrganizationDivisions)
      .where(
        and(
          eq(salesOrganizationDivisions.salesOrganizationId, salesOrganizationId),
          notInArray(salesOrganizationDivisions.divisionId, divisionIds),
        ),
      );
    await this.db
      .insert(salesOrganizationDivisions)
      .values(divisionIds.map((divisionId) => ({ organizationId: orgId, salesOrganizationId, divisionId })))
      .onConflictDoNothing();
  }
}
