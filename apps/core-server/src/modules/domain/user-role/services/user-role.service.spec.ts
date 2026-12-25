import 'reflect-metadata';
import { CatalogDomainService } from '@domain/catalog/services/catalog.service';
import { OrganizationDomainRepository } from '@domain/organization/repositories/organization.repository';
import { RoleDomainRepository } from '@domain/organization/repositories/role.repository';
import { SiteDomainRepository } from '@domain/site/repositories/site.repository';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { PurchasingOrgContextCacheService } from '@/context/purchasing-org-context/purchasing-org-context-cache.service';
import { PermissionSetCacheService } from '@/rbac/services/permission-set-cache.service';
import { UserRoleAssignmentDomainRepository } from '../repositories/user-role-assignment.repository';
import { UserRoleDomainService } from './user-role.service';

const ORG_ID = '019a0000-0000-7000-8000-000000000001';
const OTHER_ORG_ID = '019a0000-0000-7000-8000-000000000002';
const USER_ID = '019a0000-0000-7000-8000-000000000003';
const ROLE_ID = '019a0000-0000-7000-8000-000000000004';
const PO_ID = '019a0000-0000-7000-8000-000000000010';
const LE_ID = '019a0000-0000-7000-8000-000000000020';
const GROUP_PH = '019a0000-0000-7000-8000-000000000030';
const GROUP_FM = '019a0000-0000-7000-8000-000000000031';

describe('UserRoleDomainService.assignRole', () => {
  let service: UserRoleDomainService;
  let assignments: Record<string, jest.Mock>;
  let purchasingOrgContextCache: { invalidateUser: jest.Mock };

  beforeEach(async () => {
    assignments = {
      findPurchasingOrganizationById: jest
        .fn()
        .mockResolvedValue({ id: PO_ID, organizationId: ORG_ID, name: 'PVS Central' }),
      findLegalEntityById: jest.fn().mockResolvedValue({ id: LE_ID, name: 'PVS Pharma' }),
      findByUserAndTarget: jest.fn().mockResolvedValue(undefined),
      transaction: jest.fn(async (fn: () => Promise<unknown>) => fn()),
      create: jest.fn(async (data) => ({ ...data, id: 'assignment-1' })),
      update: jest.fn(),
      replacePurchasingGroups: jest.fn(),
    };
    purchasingOrgContextCache = { invalidateUser: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        UserRoleDomainService,
        { provide: UserRoleAssignmentDomainRepository, useValue: assignments },
        {
          provide: RoleDomainRepository,
          useValue: { findById: jest.fn().mockResolvedValue({ id: ROLE_ID, organizationId: ORG_ID, name: 'Buyer' }) },
        },
        { provide: OrganizationDomainRepository, useValue: {} },
        { provide: SiteDomainRepository, useValue: {} },
        { provide: CatalogDomainService, useValue: {} },
        { provide: PermissionSetCacheService, useValue: { invalidateByUser: jest.fn() } },
        { provide: PurchasingOrgContextCacheService, useValue: purchasingOrgContextCache },
        { provide: EventEmitter2, useValue: { emit: jest.fn() } },
      ],
    }).compile();

    service = moduleRef.get(UserRoleDomainService);
  });

  it('writes the purchasing groups with a purchasing-organization assignment in one transaction', async () => {
    await service.assignRole(USER_ID, {
      roleId: ROLE_ID,
      purchasingOrganizationId: PO_ID,
      purchasingGroupIds: [GROUP_PH, GROUP_FM],
    });

    expect(assignments.transaction).toHaveBeenCalledTimes(1);
    expect(assignments.create).toHaveBeenCalledWith(
      expect.objectContaining({ purchasingOrganizationId: PO_ID, siteId: null, legalEntityId: null }),
    );
    expect(assignments.replacePurchasingGroups).toHaveBeenCalledWith('assignment-1', [GROUP_PH, GROUP_FM]);
    expect(purchasingOrgContextCache.invalidateUser).toHaveBeenCalledWith(USER_ID);
  });

  it('refuses purchasing groups without a purchasing organization target', async () => {
    await expect(
      service.assignRole(USER_ID, { roleId: ROLE_ID, legalEntityId: LE_ID, purchasingGroupIds: [GROUP_PH] }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.assignRole(USER_ID, { roleId: ROLE_ID, purchasingGroupIds: [GROUP_PH] }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(assignments.create).not.toHaveBeenCalled();
  });

  it('accepts an empty purchasing group list on other targets', async () => {
    await service.assignRole(USER_ID, { roleId: ROLE_ID, legalEntityId: LE_ID, purchasingGroupIds: [] });

    expect(assignments.create).toHaveBeenCalled();
    expect(assignments.replacePurchasingGroups).not.toHaveBeenCalled();
  });

  it('refuses two targets at once', async () => {
    await expect(
      service.assignRole(USER_ID, { roleId: ROLE_ID, legalEntityId: LE_ID, purchasingOrganizationId: PO_ID }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("refuses another organization's purchasing organization", async () => {
    assignments.findPurchasingOrganizationById.mockResolvedValue({
      id: PO_ID,
      organizationId: OTHER_ORG_ID,
      name: 'Elsewhere',
    });

    await expect(
      service.assignRole(USER_ID, { roleId: ROLE_ID, purchasingOrganizationId: PO_ID }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('replaces the groups of an existing assignment to the same purchasing organization', async () => {
    assignments.findByUserAndTarget.mockResolvedValue({ id: 'assignment-1', roleId: ROLE_ID });

    const result = await service.assignRole(USER_ID, {
      roleId: ROLE_ID,
      purchasingOrganizationId: PO_ID,
      purchasingGroupIds: [GROUP_FM],
    });

    expect(assignments.update).not.toHaveBeenCalled();
    expect(assignments.replacePurchasingGroups).toHaveBeenCalledWith('assignment-1', [GROUP_FM]);
    expect(result.message).toBe('Role updated successfully.');
  });
});
