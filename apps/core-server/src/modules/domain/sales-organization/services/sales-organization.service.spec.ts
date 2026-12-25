import 'reflect-metadata';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import { SalesOrgContextCacheService } from '@/context/sales-org-context/sales-org-context-cache.service';
import { OwnerNameCacheService } from '@/owner-names/owner-name-cache.service';
import { SalesAreaDomainRepository } from '../repositories/sales-area.repository';
import { SalesOrganizationDomainRepository } from '../repositories/sales-organization.repository';
import { SalesOrganizationChannelDomainRepository } from '../repositories/sales-organization-channel.repository';
import { SalesOrganizationDivisionDomainRepository } from '../repositories/sales-organization-division.repository';
import { SalesOrganizationDomainService } from './sales-organization.service';

const ORG_ID = '019a0000-0000-7000-8000-000000000001';
const LE_ID = '019a0000-0000-7000-8000-000000000002';
const SO_ID = '019a0000-0000-7000-8000-000000000003';
const GENERAL_ID = '019a0000-0000-7000-8000-000000000004';
const INTERCOMPANY_ID = '019a0000-0000-7000-8000-000000000005';
const WHOLESALE_ID = '019a0000-0000-7000-8000-000000000006';

const ROW = {
  id: SO_ID,
  organizationId: ORG_ID,
  legalEntityId: LE_ID,
  name: 'Sanjeevani India',
  code: 'sanjeevani-india',
  featureLocks: null,
  isActive: true,
  sortOrder: 1,
  createdAt: new Date('2026-12-24T10:00:00Z'),
  updatedAt: new Date('2026-12-24T10:00:00Z'),
};

describe('SalesOrganizationDomainService', () => {
  let service: SalesOrganizationDomainService;
  let repository: Record<string, jest.Mock>;
  let divisions: Record<string, jest.Mock>;
  let channels: Record<string, jest.Mock>;
  let salesAreas: Record<string, jest.Mock>;

  beforeEach(async () => {
    repository = {
      findLegalEntityInOrg: jest.fn().mockResolvedValue({ id: LE_ID, name: 'Sanjeevani Healthcare' }),
      findByOrgAndCode: jest.fn().mockResolvedValue(undefined),
      nextSortOrder: jest.fn().mockResolvedValue(1),
      create: jest.fn().mockResolvedValue(ROW),
      transaction: jest.fn((work: () => Promise<unknown>) => work()),
      findDetailById: jest.fn().mockResolvedValue({
        ...ROW,
        legalEntityName: 'Sanjeevani Healthcare',
        salesAreaCount: 1,
        deliveringSiteCount: 0,
        billingSiteCount: 0,
      }),
      findById: jest.fn().mockResolvedValue(ROW),
      countRoleAssignments: jest.fn().mockResolvedValue(0),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    divisions = {
      findDivisionByCode: jest.fn().mockResolvedValue({ id: GENERAL_ID }),
      replace: jest.fn().mockResolvedValue(undefined),
    };
    channels = {
      findChannelByCode: jest.fn().mockResolvedValue({ id: INTERCOMPANY_ID }),
      findChannels: jest.fn().mockResolvedValue([{ id: WHOLESALE_ID, name: 'Wholesale' }]),
      findBySalesOrg: jest
        .fn()
        .mockResolvedValue([
          { distributionChannelId: INTERCOMPANY_ID, channelName: 'Intercompany', channelCode: 'ic' },
        ]),
      countDeliveringSites: jest.fn().mockResolvedValue(0),
      replace: jest.fn().mockResolvedValue(undefined),
      transaction: jest.fn((work: () => Promise<unknown>) => work()),
    };
    salesAreas = {
      create: jest.fn().mockResolvedValue({ id: 'area' }),
      countByChannel: jest.fn().mockResolvedValue(0),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        SalesOrganizationDomainService,
        { provide: SalesOrganizationDomainRepository, useValue: repository },
        { provide: SalesOrganizationDivisionDomainRepository, useValue: divisions },
        { provide: SalesOrganizationChannelDomainRepository, useValue: channels },
        { provide: SalesAreaDomainRepository, useValue: salesAreas },
        { provide: SalesOrgContextCacheService, useValue: { invalidateAll: jest.fn() } },
        { provide: OwnerNameCacheService, useValue: { invalidate: jest.fn() } },
        { provide: EventEmitter2, useValue: { emit: jest.fn() } },
      ],
    }).compile();
    service = moduleRef.get(SalesOrganizationDomainService);
  });

  it('creates a sales organization of a legal entity with nothing switched on', async () => {
    const created = await service.create(ORG_ID, { legalEntityId: LE_ID, name: ROW.name, code: ROW.code });
    expect(created.legalEntityName).toBe('Sanjeevani Healthcare');
    expect(created.salesAreaCount).toBe(0);
    expect(divisions.replace).not.toHaveBeenCalled();
    expect(channels.replace).not.toHaveBeenCalled();
  });

  it('refuses dropping a channel that still has sales areas (409)', async () => {
    salesAreas.countByChannel.mockResolvedValue(1);
    await expect(service.setChannels(SO_ID, [WHOLESALE_ID])).rejects.toMatchObject({
      response: { label: 'Channel In Use' },
    });
    expect(channels.replace).not.toHaveBeenCalled();
  });

  it('replaces the channels when the dropped ones hold nothing', async () => {
    await service.setChannels(SO_ID, [WHOLESALE_ID]);
    expect(channels.replace).toHaveBeenCalledWith(ORG_ID, SO_ID, [WHOLESALE_ID]);
  });

  it('refuses a legal entity of another organization (400)', async () => {
    repository.findLegalEntityInOrg.mockResolvedValue(undefined);
    await expect(
      service.create(ORG_ID, { legalEntityId: LE_ID, name: ROW.name, code: ROW.code }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('refuses a code another sales organization uses (409)', async () => {
    repository.findByOrgAndCode.mockResolvedValue(ROW);
    await expect(
      service.create(ORG_ID, { legalEntityId: LE_ID, name: ROW.name, code: ROW.code }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses deleting a sales organization sites still bill through (409)', async () => {
    repository.findDetailById.mockResolvedValue({
      ...ROW,
      legalEntityName: 'Sanjeevani Healthcare',
      salesAreaCount: 1,
      deliveringSiteCount: 0,
      billingSiteCount: 2,
    });
    await expect(service.remove(SO_ID)).rejects.toMatchObject({ response: { label: 'Cannot Delete' } });
    expect(repository.delete).not.toHaveBeenCalled();
  });

  it('deletes a sales organization nothing holds', async () => {
    await service.remove(SO_ID);
    expect(repository.delete).toHaveBeenCalledWith(SO_ID);
  });
});
