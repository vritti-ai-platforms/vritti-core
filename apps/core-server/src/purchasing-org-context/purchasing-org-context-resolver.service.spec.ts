import 'reflect-metadata';
import { PurchasingOrganizationSiteDomainRepository } from '@domain/purchasing-organization/repositories/purchasing-organization-site.repository';
import { UserRoleAssignmentDomainRepository } from '@domain/user-role/repositories/user-role-assignment.repository';
import { Test } from '@nestjs/testing';
import { PurchasingOrgContextCacheService } from './purchasing-org-context-cache.service';
import { PurchasingOrgContextResolverService } from './purchasing-org-context-resolver.service';

const USER_ID = '019a0000-0000-7000-8000-000000000003';
const PO_ID = '019a0000-0000-7000-8000-000000000010';
const GROUP_PH = '019a0000-0000-7000-8000-000000000030';
const GROUP_FM = '019a0000-0000-7000-8000-000000000031';

describe('PurchasingOrgContextResolverService.resolveCallerGroupIds', () => {
  let resolver: PurchasingOrgContextResolverService;
  let findPurchasingGroupGrants: jest.Mock;
  let setCallerGroups: jest.Mock;

  beforeEach(async () => {
    findPurchasingGroupGrants = jest.fn();
    setCallerGroups = jest.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        PurchasingOrgContextResolverService,
        {
          provide: PurchasingOrgContextCacheService,
          useValue: { getCallerGroups: jest.fn().mockResolvedValue(null), setCallerGroups },
        },
        { provide: PurchasingOrganizationSiteDomainRepository, useValue: {} },
        { provide: UserRoleAssignmentDomainRepository, useValue: { findPurchasingGroupGrants } },
      ],
    }).compile();

    resolver = moduleRef.get(PurchasingOrgContextResolverService);
  });

  it("limits the caller to their assignment's groups", async () => {
    findPurchasingGroupGrants.mockResolvedValue([{ orgWide: false, purchasingGroupIds: [GROUP_PH] }]);

    await expect(resolver.resolveCallerGroupIds(USER_ID, PO_ID)).resolves.toEqual([GROUP_PH]);
    expect(setCallerGroups).toHaveBeenCalledWith(USER_ID, PO_ID, { purchasingGroupIds: [GROUP_PH] });
  });

  it('leaves the caller unlimited when the assignment names no groups', async () => {
    findPurchasingGroupGrants.mockResolvedValue([{ orgWide: false, purchasingGroupIds: [] }]);

    await expect(resolver.resolveCallerGroupIds(USER_ID, PO_ID)).resolves.toEqual([]);
  });

  it('leaves the caller unlimited under an org-wide role', async () => {
    findPurchasingGroupGrants.mockResolvedValue([
      { orgWide: false, purchasingGroupIds: [GROUP_PH] },
      { orgWide: true, purchasingGroupIds: [] },
    ]);

    await expect(resolver.resolveCallerGroupIds(USER_ID, PO_ID)).resolves.toEqual([]);
  });

  it('leaves the caller unlimited without any assignment there', async () => {
    findPurchasingGroupGrants.mockResolvedValue([]);

    await expect(resolver.resolveCallerGroupIds(USER_ID, PO_ID)).resolves.toEqual([]);
  });

  it('serves the cached groups without reading assignments', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        PurchasingOrgContextResolverService,
        {
          provide: PurchasingOrgContextCacheService,
          useValue: { getCallerGroups: jest.fn().mockResolvedValue({ purchasingGroupIds: [GROUP_FM] }) },
        },
        { provide: PurchasingOrganizationSiteDomainRepository, useValue: {} },
        { provide: UserRoleAssignmentDomainRepository, useValue: { findPurchasingGroupGrants } },
      ],
    }).compile();

    await expect(
      moduleRef.get(PurchasingOrgContextResolverService).resolveCallerGroupIds(USER_ID, PO_ID),
    ).resolves.toEqual([GROUP_FM]);
    expect(findPurchasingGroupGrants).not.toHaveBeenCalled();
  });
});
