import 'reflect-metadata';
import { LegalEntityDomainService } from '@domain/legal-entity/services/legal-entity.service';
import { UserRoleDomainService } from '@domain/user-role/services/user-role.service';
import { Test } from '@nestjs/testing';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import { StructureReferencesGatewayService } from '@/modules/commerce-gateway/org-api/structure-references/services/structure-references-gateway.service';
import { LegalEntityService } from './legal-entity-api.service';

const ORG_ID = '019a0000-0000-7000-8000-000000000001';
const LE_ID = '019a0000-0000-7000-8000-000000000002';
const LE_2_ID = '019a0000-0000-7000-8000-000000000007';

const LEGAL_ENTITY = { id: LE_ID, organizationId: ORG_ID, name: 'Acme Retail', country: 'IN', currencyCode: 'INR' };

describe('LegalEntityService (legal entity parties)', () => {
  let service: LegalEntityService;
  let domain: { create: jest.Mock; update: jest.Mock; findById: jest.Mock; listByOrg: jest.Mock; remove: jest.Mock };
  let parties: { ensure: jest.Mock; listRegistrations: jest.Mock; delete: jest.Mock };

  beforeEach(async () => {
    domain = {
      create: jest.fn().mockResolvedValue(LEGAL_ENTITY),
      update: jest.fn().mockResolvedValue({ success: true, message: 'Legal entity updated successfully.' }),
      findById: jest.fn().mockResolvedValue({ ...LEGAL_ENTITY, name: 'Acme Retail India' }),
      listByOrg: jest.fn(),
      remove: jest.fn().mockImplementation(async (_id, beforeDelete) => {
        await beforeDelete();
        return { success: true, message: 'Legal entity deleted successfully.' };
      }),
    };
    parties = {
      ensure: jest.fn().mockResolvedValue({ partyId: 'party-1', outcome: 'CREATED' }),
      listRegistrations: jest.fn().mockResolvedValue([]),
      delete: jest.fn().mockResolvedValue({ success: true }),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        LegalEntityService,
        { provide: LegalEntityDomainService, useValue: domain },
        { provide: UserRoleDomainService, useValue: {} },
        { provide: LegalEntityPartiesGatewayService, useValue: parties },
        { provide: StructureReferencesGatewayService, useValue: { assertNoRecords: jest.fn() } },
      ],
    }).compile();
    service = moduleRef.get(LegalEntityService);
  });

  it('creates the party of a new legal entity with its legal name', async () => {
    const created = await service.create(ORG_ID, {
      code: 'acme',
      name: 'Acme Retail',
      legalName: 'Acme Retail Private Limited',
      country: 'IN',
    } as never);

    expect(parties.ensure).toHaveBeenCalledWith({
      legalEntityId: LE_ID,
      name: 'Acme Retail',
      countryCode: 'IN',
      legalName: 'Acme Retail Private Limited',
    });
    expect(created).toMatchObject({ id: LE_ID, legalName: 'Acme Retail Private Limited' });
  });

  it("renames the party with the legal entity's resulting name and leaves its legal name", async () => {
    await service.update(LE_ID, { name: 'Acme Retail India' });

    expect(parties.ensure).toHaveBeenCalledWith({ legalEntityId: LE_ID, name: 'Acme Retail India', countryCode: 'IN' });
    expect(parties.ensure.mock.calls[0][0].legalName).toBeUndefined();
  });

  it('changes only the legal name on the party', async () => {
    domain.findById.mockResolvedValue(LEGAL_ENTITY);

    await service.update(LE_ID, { legalName: 'Acme Retail Limited' });

    expect(parties.ensure).toHaveBeenCalledWith({
      legalEntityId: LE_ID,
      name: 'Acme Retail',
      countryCode: 'IN',
      legalName: 'Acme Retail Limited',
    });
  });

  it('leaves the party alone when neither the name, the country nor the legal name changes', async () => {
    await service.update(LE_ID, { fiscalYearStart: 4 });

    expect(parties.ensure).not.toHaveBeenCalled();
  });

  it('removes the party only once the legal entity passes its checks', async () => {
    await service.remove(LE_ID);

    expect(domain.remove).toHaveBeenCalledWith(LE_ID, expect.any(Function));
    expect(parties.delete).toHaveBeenCalledWith(LE_ID);
  });

  it('reports what each legal entity needed, and nothing on a second run', async () => {
    domain.listByOrg.mockResolvedValue([LEGAL_ENTITY, { ...LEGAL_ENTITY, id: LE_2_ID, name: 'Acme Wholesale' }]);
    parties.ensure
      .mockResolvedValueOnce({ partyId: 'party-1', outcome: 'CREATED' })
      .mockResolvedValueOnce({ partyId: 'party-2', outcome: 'UPDATED' })
      .mockResolvedValueOnce({ partyId: 'party-1', outcome: 'UNCHANGED' })
      .mockResolvedValueOnce({ partyId: 'party-2', outcome: 'UNCHANGED' });

    const first = await service.ensureParties(ORG_ID);
    const second = await service.ensureParties(ORG_ID);

    expect(first).toMatchObject({ created: 1, updated: 1, unchanged: 0 });
    expect(first.legalEntities).toEqual([
      { legalEntityId: LE_ID, name: 'Acme Retail', partyId: 'party-1', outcome: 'CREATED' },
      { legalEntityId: LE_2_ID, name: 'Acme Wholesale', partyId: 'party-2', outcome: 'UPDATED' },
    ]);
    expect(second).toMatchObject({ created: 0, updated: 0, unchanged: 2 });
  });
});
