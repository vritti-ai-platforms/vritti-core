import 'reflect-metadata';
import { CatalogDomainService } from '@domain/catalog/services/catalog.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import { LegalEntityContextCacheService } from '@/legal-entity-context/legal-entity-context-cache.service';
import { OwnerNameCacheService } from '@/owner-names/owner-name-cache.service';
import { PurchasingOrgContextCacheService } from '@/purchasing-org-context/purchasing-org-context-cache.service';
import { LegalEntityDomainRepository } from '../repositories/legal-entity.repository';
import { LegalEntityDomainService } from './legal-entity.service';

const ORG_ID = '019a0000-0000-7000-8000-000000000001';
const LE_ID = '019a0000-0000-7000-8000-000000000002';

const ROW = {
  id: LE_ID,
  organizationId: ORG_ID,
  code: 'acme',
  name: 'Acme Retail Private Limited',
  country: 'IN',
  currencyCode: 'INR',
  taxRegime: 'GST',
  taxId: null,
  fiscalYearStart: 4,
  parentId: null,
  isActive: true,
  sortOrder: 1,
  featureLocks: null,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  updatedAt: new Date('2026-12-01T00:00:00Z'),
};

const CREATE_DTO = {
  code: 'acme',
  name: 'Acme Retail Private Limited',
  tradeName: 'Acme Retail',
  country: 'IN',
  currencyCode: 'INR',
  taxRegime: 'GST',
};

describe('LegalEntityDomainService transactions', () => {
  let service: LegalEntityDomainService;
  let repository: Record<string, jest.Mock>;
  let steps: string[];

  beforeEach(async () => {
    steps = [];
    repository = {
      findByOrgAndCode: jest.fn().mockResolvedValue(undefined),
      findById: jest.fn().mockResolvedValue(ROW),
      nextSortOrder: jest.fn().mockResolvedValue(1),
      countSitesByLegalEntity: jest.fn().mockResolvedValue(0),
      countChildren: jest.fn().mockResolvedValue(0),
      countPaymentDependents: jest.fn().mockResolvedValue({ payoutAccounts: 0, payoutChannelBankAccounts: 0 }),
      siblingsOrdered: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockImplementation(async () => {
        steps.push('insert');
        return ROW;
      }),
      update: jest.fn().mockImplementation(async (_id: string, data: Partial<typeof ROW>) => {
        steps.push('update');
        return { ...ROW, ...data };
      }),
      delete: jest.fn().mockImplementation(async () => {
        steps.push('delete');
      }),
      transaction: jest.fn().mockImplementation(async (run: () => Promise<unknown>) => {
        steps.push('begin');
        const result = await run();
        steps.push('commit');
        return result;
      }),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        LegalEntityDomainService,
        { provide: LegalEntityDomainRepository, useValue: repository },
        { provide: CatalogDomainService, useValue: {} },
        { provide: EventEmitter2, useValue: { emit: jest.fn() } },
        { provide: OwnerNameCacheService, useValue: { invalidate: jest.fn() } },
        { provide: LegalEntityContextCacheService, useValue: { invalidate: jest.fn() } },
        { provide: PurchasingOrgContextCacheService, useValue: { invalidateAll: jest.fn() } },
      ],
    }).compile();
    service = moduleRef.get(LegalEntityDomainService);
  });

  it('runs afterInsert with the new legal entity inside the insert transaction', async () => {
    const afterInsert = jest.fn().mockImplementation(async () => {
      steps.push('party');
    });

    const created = await service.create(ORG_ID, CREATE_DTO as never, afterInsert);

    expect(afterInsert).toHaveBeenCalledWith(expect.objectContaining({ id: LE_ID, name: ROW.name, country: 'IN' }));
    expect(steps).toEqual(['begin', 'insert', 'party', 'commit']);
    expect(created.id).toBe(LE_ID);
  });

  it('fails the create without committing when afterInsert is refused', async () => {
    const refused = new Error('Trade Name Required');

    await expect(service.create(ORG_ID, CREATE_DTO as never, jest.fn().mockRejectedValue(refused))).rejects.toBe(
      refused,
    );
    expect(steps).toEqual(['begin', 'insert']);
  });

  it('runs afterUpdate with the updated legal entity inside the update transaction', async () => {
    const afterUpdate = jest.fn().mockImplementation(async () => {
      steps.push('party');
    });

    await service.update(LE_ID, { name: 'Acme Retail Limited' }, afterUpdate);

    expect(afterUpdate).toHaveBeenCalledWith(expect.objectContaining({ id: LE_ID, name: 'Acme Retail Limited' }));
    expect(steps).toEqual(['begin', 'update', 'party', 'commit']);
  });

  it('fails the update without committing when afterUpdate is refused', async () => {
    const refused = new Error('commerce down');

    await expect(
      service.update(LE_ID, { name: 'Acme Retail Limited' }, jest.fn().mockRejectedValue(refused)),
    ).rejects.toBe(refused);
    expect(steps).toEqual(['begin', 'update']);
  });

  it('deletes the legal entity and runs afterDelete inside one transaction', async () => {
    const afterDelete = jest.fn().mockImplementation(async () => {
      steps.push('party');
    });

    await service.remove(LE_ID, afterDelete);

    expect(steps).toEqual(['begin', 'delete', 'party', 'commit']);
  });

  it('keeps the legal entity when afterDelete is refused', async () => {
    await expect(
      service.remove(LE_ID, jest.fn().mockRejectedValue(new Error('Supplier stands on it'))),
    ).rejects.toThrow('Supplier stands on it');
    expect(steps).not.toContain('commit');
  });
});
