import 'reflect-metadata';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { AUTH_STATUS_EVENTS } from '@/common/events/auth-status.events';
import { PurchasingOrgContextCacheService } from '@/context/purchasing-org-context/purchasing-org-context-cache.service';
import { OwnerNameCacheService } from '@/owner-names/owner-name-cache.service';
import { PurchasingOrganizationDomainRepository } from '../repositories/purchasing-organization.repository';
import { PurchasingOrganizationSiteDomainRepository } from '../repositories/purchasing-organization-site.repository';
import { PurchasingOrganizationDomainService } from './purchasing-organization.service';

const ORG_ID = '019a0000-0000-7000-8000-000000000001';
const PO_ID = '019a0000-0000-7000-8000-000000000010';
const OTHER_PO_ID = '019a0000-0000-7000-8000-000000000011';
const SITE_ID = '019a0000-0000-7000-8000-000000000020';

const purchasingOrganization = {
  id: PO_ID,
  organizationId: ORG_ID,
  name: 'PVS Central',
  code: 'pvs-central',
  featureLocks: null,
  isActive: true,
  sortOrder: 1,
  createdAt: new Date('2026-11-28T00:00:00Z'),
  updatedAt: new Date('2026-11-28T00:00:00Z'),
};

const site = { id: SITE_ID, organizationId: ORG_ID, name: 'Kompally Warehouse' };

function membership(id: string, purchasingOrganizationId: string, isStandard: boolean) {
  return { id, organizationId: ORG_ID, purchasingOrganizationId, siteId: SITE_ID, isStandard, createdAt: new Date() };
}

describe('PurchasingOrganizationDomainService', () => {
  let service: PurchasingOrganizationDomainService;
  let poRepository: Record<string, jest.Mock>;
  let siteRepository: Record<string, jest.Mock>;
  let contextCache: { invalidateAll: jest.Mock };
  let eventEmitter: { emit: jest.Mock };
  let writes: string[];

  beforeEach(async () => {
    writes = [];
    poRepository = {
      findById: jest.fn().mockResolvedValue(purchasingOrganization),
      findByOrgAndCode: jest.fn().mockResolvedValue(undefined),
      nextSortOrder: jest.fn().mockResolvedValue(3),
      create: jest.fn(async (data) => ({ ...purchasingOrganization, ...data, id: PO_ID })),
      countRoleAssignments: jest.fn().mockResolvedValue(0),
      delete: jest.fn(),
    };
    siteRepository = {
      findSiteInOrg: jest.fn().mockResolvedValue(site),
      findMembership: jest.fn().mockResolvedValue(undefined),
      findStandardForSite: jest.fn().mockResolvedValue(undefined),
      countOtherMemberships: jest.fn().mockResolvedValue(0),
      transaction: jest.fn(async (fn: () => Promise<unknown>) => fn()),
      create: jest.fn(async (data) => {
        writes.push(`create:${data.purchasingOrganizationId}:${data.isStandard}`);
        return data;
      }),
      update: jest.fn(async (id: string, data: { isStandard: boolean }) => {
        writes.push(`update:${id}:${data.isStandard}`);
      }),
      delete: jest.fn(async (id: string) => {
        writes.push(`delete:${id}`);
      }),
    };
    contextCache = { invalidateAll: jest.fn() };
    eventEmitter = { emit: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        PurchasingOrganizationDomainService,
        { provide: PurchasingOrganizationDomainRepository, useValue: poRepository },
        { provide: PurchasingOrganizationSiteDomainRepository, useValue: siteRepository },
        { provide: PurchasingOrgContextCacheService, useValue: contextCache },
        { provide: OwnerNameCacheService, useValue: { invalidate: jest.fn() } },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    service = moduleRef.get(PurchasingOrganizationDomainService);
  });

  describe('create', () => {
    it('places a new purchasing organization after the others', async () => {
      const created = await service.create(ORG_ID, { name: 'PVS Central', code: 'pvs-central' });

      expect(poRepository.create).toHaveBeenCalledWith(expect.objectContaining({ code: 'pvs-central', sortOrder: 3 }));
      expect(created.siteCount).toBe(0);
    });

    it('rejects a code already used in the organization', async () => {
      poRepository.findByOrgAndCode.mockResolvedValue(purchasingOrganization);

      await expect(service.create(ORG_ID, { name: 'Again', code: 'pvs-central' })).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('addSite', () => {
    it('makes the site standard when it has no standard purchasing organization yet', async () => {
      await service.addSite(PO_ID, { siteId: SITE_ID });

      expect(writes).toEqual([`create:${PO_ID}:true`]);
      expect(contextCache.invalidateAll).toHaveBeenCalled();
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        AUTH_STATUS_EVENTS.PURCHASING_ORG_UPDATED,
        expect.objectContaining({ purchasingOrgId: PO_ID, orgId: ORG_ID }),
      );
    });

    it('keeps the existing standard when not asked to take it', async () => {
      siteRepository.findStandardForSite.mockResolvedValue(membership('m-old', OTHER_PO_ID, true));

      await service.addSite(PO_ID, { siteId: SITE_ID });

      expect(writes).toEqual([`create:${PO_ID}:false`]);
    });

    it('moves the standard flag from the previous purchasing organization before inserting', async () => {
      siteRepository.findStandardForSite.mockResolvedValue(membership('m-old', OTHER_PO_ID, true));

      await service.addSite(PO_ID, { siteId: SITE_ID, isStandard: true });

      expect(siteRepository.transaction).toHaveBeenCalledTimes(1);
      expect(writes).toEqual(['update:m-old:false', `create:${PO_ID}:true`]);
    });

    it('refuses a site of another organization', async () => {
      siteRepository.findSiteInOrg.mockResolvedValue(undefined);

      await expect(service.addSite(PO_ID, { siteId: SITE_ID })).rejects.toThrow();
      expect(writes).toEqual([]);
    });

    it('refuses a site already in the purchasing organization', async () => {
      siteRepository.findMembership.mockResolvedValue(membership('m-1', PO_ID, false));

      await expect(service.addSite(PO_ID, { siteId: SITE_ID })).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('setStandard', () => {
    it('moves the flag from the current standard membership in one transaction', async () => {
      siteRepository.findMembership.mockResolvedValue(membership('m-new', PO_ID, false));
      siteRepository.findStandardForSite.mockResolvedValue(membership('m-old', OTHER_PO_ID, true));

      await service.setStandard(PO_ID, SITE_ID);

      expect(siteRepository.transaction).toHaveBeenCalledTimes(1);
      expect(writes).toEqual(['update:m-old:false', 'update:m-new:true']);
    });

    it('does nothing when the purchasing organization is already standard', async () => {
      siteRepository.findMembership.mockResolvedValue(membership('m-1', PO_ID, true));

      await service.setStandard(PO_ID, SITE_ID);

      expect(writes).toEqual([]);
    });

    it('fails for a site that is not a member', async () => {
      await expect(service.setStandard(PO_ID, SITE_ID)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('removeSite', () => {
    it("refuses removing the site's standard membership while it has other memberships", async () => {
      siteRepository.findMembership.mockResolvedValue(membership('m-1', PO_ID, true));
      siteRepository.countOtherMemberships.mockResolvedValue(1);

      const error = await service.removeSite(PO_ID, SITE_ID).catch((thrown: ConflictException) => thrown);
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        detail: expect.stringContaining('Make another purchasing organization standard for this site first'),
      });
      expect(writes).toEqual([]);
    });

    it("removes the site's only membership even though it is standard", async () => {
      siteRepository.findMembership.mockResolvedValue(membership('m-1', PO_ID, true));

      await service.removeSite(PO_ID, SITE_ID);

      expect(writes).toEqual(['delete:m-1']);
    });

    it('removes a non-standard membership without checking the others', async () => {
      siteRepository.findMembership.mockResolvedValue(membership('m-1', PO_ID, false));

      await service.removeSite(PO_ID, SITE_ID);

      expect(siteRepository.countOtherMemberships).not.toHaveBeenCalled();
      expect(writes).toEqual(['delete:m-1']);
    });
  });

  describe('remove', () => {
    it('refuses deleting a purchasing organization role assignments target', async () => {
      poRepository.countRoleAssignments.mockResolvedValue(2);

      await expect(service.remove(PO_ID)).rejects.toBeInstanceOf(ConflictException);
      expect(poRepository.delete).not.toHaveBeenCalled();
    });
  });
});
