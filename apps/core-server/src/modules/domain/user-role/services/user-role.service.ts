import { CatalogDomainService } from '@domain/catalog/services/catalog.service';
import { OrganizationDomainRepository } from '@domain/organization/repositories/organization.repository';
import { RoleDomainRepository } from '@domain/organization/repositories/role.repository';
import { SiteDomainRepository } from '@domain/site/repositories/site.repository';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { AUTH_STATUS_EVENTS, UserUpdatedEvent } from '@/common/events/auth-status.events';
import { PurchasingOrgContextCacheService } from '@/context/purchasing-org-context/purchasing-org-context-cache.service';
import type { AssignmentType, Role, Site } from '@/db/schema';
import { templateAssignableAtSite } from '@/rbac/permission-dependencies';
import { PermissionSetCacheService } from '@/rbac/services/permission-set-cache.service';
import type { AssignRoleInternalDto } from '../dto/request/assign-role-internal.dto';
import {
  type AssignmentTarget,
  type AssignmentWithNames,
  type AssignmentWithRoleName,
  UserRoleAssignmentDomainRepository,
} from '../repositories/user-role-assignment.repository';

@Injectable()
export class UserRoleDomainService {
  private readonly logger = new Logger(UserRoleDomainService.name);

  constructor(
    private readonly userRoleAssignmentRepository: UserRoleAssignmentDomainRepository,
    private readonly roleRepository: RoleDomainRepository,
    private readonly organizationRepository: OrganizationDomainRepository,
    private readonly siteRepository: SiteDomainRepository,
    private readonly catalogService: CatalogDomainService,
    private readonly permissionSetCache: PermissionSetCacheService,
    private readonly purchasingOrgContextCache: PurchasingOrgContextCacheService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  // Re-pushes fresh auth-state to the user's live SSE connections after their entitlements change
  private emitUserUpdated(userId: string): void {
    this.eventEmitter.emit(AUTH_STATUS_EVENTS.USER_UPDATED, new UserUpdatedEvent(userId));
  }

  // Assigns (or replaces) a user's single role at a target: site, legal entity, purchasing or sales organization, or
  // org-wide; a purchasing-organization assignment may be limited to purchasing groups
  async assignRole(userId: string, dto: AssignRoleInternalDto): Promise<SuccessResponseDto> {
    const targetCount = [dto.siteId, dto.legalEntityId, dto.purchasingOrganizationId, dto.salesOrganizationId].filter(
      Boolean,
    ).length;
    if (targetCount > 1) {
      throw new BadRequestException({
        label: 'Invalid Target',
        detail:
          'Provide at most one of siteId, legalEntityId, purchasingOrganizationId or salesOrganizationId (none = org-wide).',
      });
    }

    if (dto.purchasingGroupIds?.length && !dto.purchasingOrganizationId) {
      throw new BadRequestException({
        label: 'Invalid Purchasing Groups',
        detail: 'Purchasing groups can only limit an assignment to a purchasing organization.',
        errors: [{ field: 'purchasingGroupIds', message: 'Needs a purchasing organization' }],
      });
    }

    const role = await this.roleRepository.findById(dto.roleId);
    if (!role) throw new NotFoundException('Role not found.');

    const target: AssignmentTarget = {
      siteId: dto.siteId ?? null,
      legalEntityId: dto.legalEntityId ?? null,
      purchasingOrganizationId: dto.purchasingOrganizationId ?? null,
      salesOrganizationId: dto.salesOrganizationId ?? null,
    };
    const targetLabel = await this.resolveTargetLabel(target, role.organizationId);
    const purchasingGroupIds = dto.purchasingGroupIds ?? [];

    // SITE targets must match the template's site type; GROUP/LE/ORG targets are allowed (resolution intersects per site)
    if (target.siteId) {
      const site = await this.siteRepository.findById(target.siteId);
      if (site) await this.assertRoleAppliesToSite(role, site);
    }

    // One role per user per target — replace the existing assignment's role and groups if there is one
    const existing = await this.userRoleAssignmentRepository.findByUserAndTarget(userId, target);
    if (existing) {
      if (existing.roleId === dto.roleId && !target.purchasingOrganizationId) {
        return { success: true, message: 'Role already assigned.' };
      }
      await this.userRoleAssignmentRepository.transaction(async () => {
        if (existing.roleId !== dto.roleId) {
          await this.userRoleAssignmentRepository.update(existing.id, { roleId: dto.roleId, updatedAt: new Date() });
        }
        if (target.purchasingOrganizationId) {
          await this.userRoleAssignmentRepository.replacePurchasingGroups(existing.id, purchasingGroupIds);
        }
      });
      await this.afterAssignmentsChanged(userId);
      this.logger.log(`Updated role to "${role.name}" for user ${userId} at ${targetLabel}`);
      return { success: true, message: 'Role updated successfully.' };
    }

    await this.userRoleAssignmentRepository.transaction(async () => {
      const created = await this.userRoleAssignmentRepository.create({
        userId,
        roleId: dto.roleId,
        ...target,
        assignmentType: (dto.assignmentType as AssignmentType) ?? 'DIRECT',
      });
      if (purchasingGroupIds.length > 0) {
        await this.userRoleAssignmentRepository.replacePurchasingGroups(created.id, purchasingGroupIds);
      }
    });

    await this.afterAssignmentsChanged(userId);
    this.logger.log(`Assigned role "${role.name}" to user ${userId} at ${targetLabel}`);
    return { success: true, message: 'Role assigned successfully.' };
  }

  // Rejects assigning a role at a site unless its template is SITE-scoped with a matching site type; custom/unknown templates pass
  private async assertRoleAppliesToSite(role: Role, site: Site): Promise<void> {
    const [snapshot, org] = await Promise.all([
      this.catalogService.getActiveSnapshot(),
      this.organizationRepository.findById(role.organizationId),
    ]);
    const template = org?.businessCode
      ? snapshot?.businesses?.[org.businessCode]?.roleTemplates?.[role.code]
      : undefined;
    if (!templateAssignableAtSite(template, site.type)) {
      const reason =
        template && template.scope !== 'SITE'
          ? `is ${template.scope}-scoped and can only be assigned at that level`
          : `targets ${template?.siteType} sites`;
      throw new BadRequestException({
        label: 'Role Not Applicable',
        detail: `"${role.name}" ${reason}, so it cannot be assigned at "${site.name}" (${site.type}).`,
        errors: [{ field: 'roleId', message: 'Incompatible role scope' }],
      });
    }
  }

  // Lists all role assignments for a user with the role name and purchasing groups
  async findRoleAssignments(userId: string): Promise<AssignmentWithRoleName[]> {
    return this.userRoleAssignmentRepository.findByUser(userId);
  }

  // Lists all role assignments directly targeting a site with user and role names
  async findBySite(siteId: string): Promise<AssignmentWithNames[]> {
    return this.userRoleAssignmentRepository.findBySite(siteId);
  }

  // Lists all role assignments directly targeting a purchasing organization with user and role names
  async findByPurchasingOrg(purchasingOrganizationId: string): Promise<AssignmentWithNames[]> {
    return this.userRoleAssignmentRepository.findByPurchasingOrg(purchasingOrganizationId);
  }

  // Lists all role assignments directly targeting a sales organization with user and role names
  async findBySalesOrg(salesOrganizationId: string): Promise<AssignmentWithNames[]> {
    return this.userRoleAssignmentRepository.findBySalesOrg(salesOrganizationId);
  }

  // Lists all role assignments directly targeting a legal entity with user and role names
  async findByLegalEntity(legalEntityId: string): Promise<AssignmentWithNames[]> {
    return this.userRoleAssignmentRepository.findByLegalEntity(legalEntityId);
  }

  // Lists all org-wide role assignments with user and role names
  async findOrgWide(orgId: string): Promise<AssignmentWithNames[]> {
    return this.userRoleAssignmentRepository.findOrgWide(orgId);
  }

  // Returns user ids to re-push when an org-scoped entity (org or legal entity) changes
  async findUserIdsForOrg(orgId: string): Promise<string[]> {
    return this.userRoleAssignmentRepository.findUserIdsByOrg(orgId);
  }

  // Removes a role assignment by ID
  async removeRoleAssignment(assignmentId: string): Promise<SuccessResponseDto> {
    const assignment = await this.userRoleAssignmentRepository.findById(assignmentId);
    if (!assignment) throw new NotFoundException('Role assignment not found.');

    await this.userRoleAssignmentRepository.delete(assignmentId);

    await this.afterAssignmentsChanged(assignment.userId);
    this.logger.log(`Removed role assignment ${assignmentId}`);
    return { success: true, message: 'Role assignment removed successfully.' };
  }

  // Validates the assignment target exists and returns a log label for it
  private async resolveTargetLabel(target: AssignmentTarget, orgId: string): Promise<string> {
    if (target.siteId) {
      const site = await this.siteRepository.findById(target.siteId);
      if (!site) throw new NotFoundException('Site not found.');
      return `site "${site.name}"`;
    }
    if (target.legalEntityId) {
      const legalEntity = await this.userRoleAssignmentRepository.findLegalEntityById(target.legalEntityId);
      if (!legalEntity) throw new NotFoundException('Legal entity not found.');
      return `legal entity "${legalEntity.name}"`;
    }
    if (target.purchasingOrganizationId) {
      const purchasingOrganization = await this.userRoleAssignmentRepository.findPurchasingOrganizationById(
        target.purchasingOrganizationId,
      );
      if (!purchasingOrganization || purchasingOrganization.organizationId !== orgId) {
        throw new NotFoundException('Purchasing organization not found.');
      }
      return `purchasing organization "${purchasingOrganization.name}"`;
    }
    if (target.salesOrganizationId) {
      const salesOrganization = await this.userRoleAssignmentRepository.findSalesOrganizationById(
        target.salesOrganizationId,
      );
      if (!salesOrganization || salesOrganization.organizationId !== orgId) {
        throw new NotFoundException('Sales organization not found.');
      }
      return `sales organization "${salesOrganization.name}"`;
    }
    return 'the organization';
  }

  // Drops the user's cached permissions and purchasing groups and re-pushes their auth state
  private async afterAssignmentsChanged(userId: string): Promise<void> {
    await Promise.all([
      this.permissionSetCache.invalidateByUser(userId),
      this.purchasingOrgContextCache.invalidateUser(userId),
    ]);
    this.emitUserUpdated(userId);
  }
}
