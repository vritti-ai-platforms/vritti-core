import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, isNull, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import type { FeatureUnlocks, RevokedGrants } from '@vritti/platform/licensing';
import {
  type LegalEntity,
  legalEntities,
  type PurchasingOrganization,
  purchasingOrganizations,
  roles,
  type SalesOrganization,
  salesOrganizations,
  type UserRoleAssignment,
  userRoleAssignmentPurchasingGroups,
  userRoleAssignments,
  users,
} from '@/db/schema';

export interface AssignmentRoleGrants {
  features: FeatureUnlocks;
  code: string;
  name: string;
  revoked: RevokedGrants | null;
  siteId: string | null;
  legalEntityId: string | null;
  purchasingOrganizationId: string | null;
  salesOrganizationId: string | null;
}

export interface AssignmentTarget {
  siteId: string | null;
  legalEntityId: string | null;
  purchasingOrganizationId: string | null;
  salesOrganizationId: string | null;
}

export type AssignmentWithGroups = UserRoleAssignment & { purchasingGroupIds: string[] };

export type AssignmentWithRoleName = AssignmentWithGroups & { roleName: string };

export type AssignmentWithNames = AssignmentWithRoleName & { userName: string; userEmail: string };

export interface PurchasingGroupGrant {
  orgWide: boolean;
  purchasingGroupIds: string[];
}

@Injectable()
export class UserRoleAssignmentDomainRepository extends PrimaryBaseRepository<typeof userRoleAssignments> {
  constructor(database: PrimaryDatabaseService) {
    super(database, userRoleAssignments);
  }

  // Finds all role assignments for a user with the role name
  async findByUser(userId: string): Promise<AssignmentWithRoleName[]> {
    const rows = await this.db
      .select({
        id: userRoleAssignments.id,
        userId: userRoleAssignments.userId,
        roleId: userRoleAssignments.roleId,
        siteId: userRoleAssignments.siteId,
        legalEntityId: userRoleAssignments.legalEntityId,
        purchasingOrganizationId: userRoleAssignments.purchasingOrganizationId,
        salesOrganizationId: userRoleAssignments.salesOrganizationId,
        purchasingGroupIds: this.purchasingGroupIdsExpression(),
        assignmentType: userRoleAssignments.assignmentType,
        grantedBy: userRoleAssignments.grantedBy,
        isActive: userRoleAssignments.isActive,
        createdAt: userRoleAssignments.createdAt,
        updatedAt: userRoleAssignments.updatedAt,
        roleName: roles.name,
      })
      .from(userRoleAssignments)
      .innerJoin(roles, eq(roles.id, userRoleAssignments.roleId))
      .where(eq(userRoleAssignments.userId, userId));

    return rows as AssignmentWithRoleName[];
  }

  // Finds all role assignments directly targeting a site with user and role names
  async findBySite(siteId: string): Promise<AssignmentWithNames[]> {
    return this.findWithNames(eq(userRoleAssignments.siteId, siteId));
  }

  // Finds all role assignments directly targeting a purchasing organization with user and role names
  async findByPurchasingOrg(purchasingOrganizationId: string): Promise<AssignmentWithNames[]> {
    return this.findWithNames(eq(userRoleAssignments.purchasingOrganizationId, purchasingOrganizationId));
  }

  // Finds all role assignments directly targeting a sales organization with user and role names
  async findBySalesOrg(salesOrganizationId: string): Promise<AssignmentWithNames[]> {
    return this.findWithNames(eq(userRoleAssignments.salesOrganizationId, salesOrganizationId));
  }

  // Finds all role assignments directly targeting a legal entity with user and role names
  async findByLegalEntity(legalEntityId: string): Promise<AssignmentWithNames[]> {
    return this.findWithNames(eq(userRoleAssignments.legalEntityId, legalEntityId));
  }

  // Finds all org-wide role assignments (no site, group, legal entity, purchasing or sales organization target) with user and
  // role names
  async findOrgWide(orgId: string): Promise<AssignmentWithNames[]> {
    return this.findWithNames(
      and(
        eq(roles.organizationId, orgId),
        isNull(userRoleAssignments.siteId),
        isNull(userRoleAssignments.legalEntityId),
        isNull(userRoleAssignments.purchasingOrganizationId),
        isNull(userRoleAssignments.salesOrganizationId),
      ),
    );
  }

  // Selects assignment rows joined with user and role names for the given condition
  private async findWithNames(condition: SQL | undefined): Promise<AssignmentWithNames[]> {
    const rows = await this.db
      .select({
        id: userRoleAssignments.id,
        userId: userRoleAssignments.userId,
        roleId: userRoleAssignments.roleId,
        siteId: userRoleAssignments.siteId,
        legalEntityId: userRoleAssignments.legalEntityId,
        purchasingOrganizationId: userRoleAssignments.purchasingOrganizationId,
        salesOrganizationId: userRoleAssignments.salesOrganizationId,
        purchasingGroupIds: this.purchasingGroupIdsExpression(),
        assignmentType: userRoleAssignments.assignmentType,
        grantedBy: userRoleAssignments.grantedBy,
        isActive: userRoleAssignments.isActive,
        createdAt: userRoleAssignments.createdAt,
        updatedAt: userRoleAssignments.updatedAt,
        userName: users.fullName,
        userEmail: users.email,
        roleName: roles.name,
      })
      .from(userRoleAssignments)
      .innerJoin(users, eq(users.id, userRoleAssignments.userId))
      .innerJoin(roles, eq(roles.id, userRoleAssignments.roleId))
      .where(condition);

    return rows as AssignmentWithNames[];
  }

  // Finds all role assignments for a user with each role's grants and target columns
  async findGrantsByUser(userId: string): Promise<AssignmentRoleGrants[]> {
    return this.db
      .select({
        features: roles.features,
        code: roles.code,
        name: roles.name,
        revoked: roles.revoked,
        siteId: userRoleAssignments.siteId,
        legalEntityId: userRoleAssignments.legalEntityId,
        purchasingOrganizationId: userRoleAssignments.purchasingOrganizationId,
        salesOrganizationId: userRoleAssignments.salesOrganizationId,
      })
      .from(userRoleAssignments)
      .innerJoin(roles, eq(roles.id, userRoleAssignments.roleId))
      .where(eq(userRoleAssignments.userId, userId));
  }

  // Finds the user's active org-wide assignments and their active assignment to a purchasing organization, each with
  // the purchasing groups it is limited to
  async findPurchasingGroupGrants(userId: string, purchasingOrganizationId: string): Promise<PurchasingGroupGrant[]> {
    return this.db
      .select({
        orgWide: sql<boolean>`${userRoleAssignments.purchasingOrganizationId} is null`,
        purchasingGroupIds: this.purchasingGroupIdsExpression(),
      })
      .from(userRoleAssignments)
      .where(
        and(
          eq(userRoleAssignments.userId, userId),
          eq(userRoleAssignments.isActive, true),
          or(
            eq(userRoleAssignments.purchasingOrganizationId, purchasingOrganizationId),
            and(
              isNull(userRoleAssignments.siteId),
              isNull(userRoleAssignments.legalEntityId),
              isNull(userRoleAssignments.purchasingOrganizationId),
              isNull(userRoleAssignments.salesOrganizationId),
            ),
          ),
        ),
      );
  }

  // Finds a legal entity by ID for assignment-target validation
  async findLegalEntityById(id: string): Promise<LegalEntity | undefined> {
    const rows = await this.db.select().from(legalEntities).where(eq(legalEntities.id, id)).limit(1);
    return rows[0];
  }

  // Finds a purchasing organization by ID for assignment-target validation
  async findPurchasingOrganizationById(id: string): Promise<PurchasingOrganization | undefined> {
    const rows = await this.db
      .select()
      .from(purchasingOrganizations)
      .where(eq(purchasingOrganizations.id, id))
      .limit(1);
    return rows[0];
  }

  // Finds the organization's purchasing organizations in display order for session-structure resolution
  async findPurchasingOrganizationsByOrg(orgId: string): Promise<PurchasingOrganization[]> {
    return this.db
      .select()
      .from(purchasingOrganizations)
      .where(eq(purchasingOrganizations.organizationId, orgId))
      .orderBy(asc(purchasingOrganizations.sortOrder), asc(purchasingOrganizations.name));
  }

  // Finds a sales organization by ID for assignment-target validation
  async findSalesOrganizationById(id: string): Promise<SalesOrganization | undefined> {
    const rows = await this.db.select().from(salesOrganizations).where(eq(salesOrganizations.id, id)).limit(1);
    return rows[0];
  }

  // Finds the organization's sales organizations in display order for session-structure resolution
  async findSalesOrganizationsByOrg(orgId: string): Promise<SalesOrganization[]> {
    return this.db
      .select()
      .from(salesOrganizations)
      .where(eq(salesOrganizations.organizationId, orgId))
      .orderBy(asc(salesOrganizations.sortOrder), asc(salesOrganizations.name));
  }

  // Finds the user's single assignment for an exact target (one role per user per target)
  async findByUserAndTarget(userId: string, target: AssignmentTarget): Promise<UserRoleAssignment | undefined> {
    const rows = await this.db
      .select()
      .from(userRoleAssignments)
      .where(
        and(
          eq(userRoleAssignments.userId, userId),
          target.siteId ? eq(userRoleAssignments.siteId, target.siteId) : isNull(userRoleAssignments.siteId),
          target.legalEntityId
            ? eq(userRoleAssignments.legalEntityId, target.legalEntityId)
            : isNull(userRoleAssignments.legalEntityId),
          target.purchasingOrganizationId
            ? eq(userRoleAssignments.purchasingOrganizationId, target.purchasingOrganizationId)
            : isNull(userRoleAssignments.purchasingOrganizationId),
          target.salesOrganizationId
            ? eq(userRoleAssignments.salesOrganizationId, target.salesOrganizationId)
            : isNull(userRoleAssignments.salesOrganizationId),
        ),
      )
      .limit(1);
    return rows[0] as UserRoleAssignment | undefined;
  }

  // Replaces the purchasing groups an assignment is limited to; an empty list leaves it unlimited
  async replacePurchasingGroups(roleAssignmentId: string, purchasingGroupIds: string[]): Promise<void> {
    await this.db
      .delete(userRoleAssignmentPurchasingGroups)
      .where(eq(userRoleAssignmentPurchasingGroups.roleAssignmentId, roleAssignmentId));
    if (purchasingGroupIds.length === 0) return;
    await this.db
      .insert(userRoleAssignmentPurchasingGroups)
      .values(purchasingGroupIds.map((purchasingGroupId) => ({ roleAssignmentId, purchasingGroupId })));
  }

  // Finds user ids holding any assignment in an organization for SSE re-push fan-out — joins only non-RLS tables
  // (roles, user_role_assignments) so it works in the RLS-less event-listener context
  async findUserIdsByOrg(orgId: string): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ userId: userRoleAssignments.userId })
      .from(userRoleAssignments)
      .innerJoin(roles, eq(roles.id, userRoleAssignments.roleId))
      .where(eq(roles.organizationId, orgId));
    return rows.map((r) => r.userId);
  }

  // The purchasing group ids an assignment row is limited to, sorted; empty when it is not limited
  private purchasingGroupIdsExpression() {
    return sql<string[]>`coalesce((
      select array_agg(${userRoleAssignmentPurchasingGroups.purchasingGroupId}::text order by ${userRoleAssignmentPurchasingGroups.purchasingGroupId})
      from ${userRoleAssignmentPurchasingGroups}
      where ${userRoleAssignmentPurchasingGroups.roleAssignmentId} = ${userRoleAssignments.id}
    ), '{}'::text[])`;
  }
}
