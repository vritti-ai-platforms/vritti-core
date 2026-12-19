import 'reflect-metadata';
import { LegalEntityDomainService } from '@domain/legal-entity/services/legal-entity.service';
import { UserRoleDomainService } from '@domain/user-role/services/user-role.service';
import { Test } from '@nestjs/testing';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import { StructureReferencesGatewayService } from '@/modules/commerce-gateway/org-api/structure-references/services/structure-references-gateway.service';
import { LegalEntityService } from './legal-entity-api.service';

const ORG_ID = '019a0000-0000-7000-8000-000000000001';
const LE_ID = '019a0000-0000-7000-8000-000000000002';

const LEGAL_ENTITY = {
  id: LE_ID,
  organizationId: ORG_ID,
  name: 'Acme Retail Private Limited',
  country: 'IN',
  currencyCode: 'INR',
  fiscalYearStart: 4,
};

const COMMIT_FAILED = new Error('could not serialize access');

describe('LegalEntityService (legal entity parties)', () => {
  let service: LegalEntityService;
  let domain: { create: jest.Mock; update: jest.Mock; findById: jest.Mock; remove: jest.Mock };
  let parties: { ensure: jest.Mock; listRegistrations: jest.Mock; listTradeNames: jest.Mock; delete: jest.Mock };

  beforeEach(async () => {
    domain = {
      create: jest.fn().mockImplementation(async (_orgId, _dto, afterInsert) => {
        await afterInsert(LEGAL_ENTITY);
        return LEGAL_ENTITY;
      }),
      update: jest.fn().mockImplementation(async (_id, dto, afterUpdate) => {
        if (afterUpdate) await afterUpdate({ ...LEGAL_ENTITY, ...dto });
        return { success: true, message: 'Legal entity updated successfully.' };
      }),
      findById: jest.fn().mockResolvedValue(LEGAL_ENTITY),
      remove: jest.fn().mockImplementation(async (_id, afterDelete) => {
        await afterDelete();
        return { success: true, message: 'Legal entity deleted successfully.' };
      }),
    };
    parties = {
      ensure: jest.fn().mockResolvedValue({ partyId: 'party-1', outcome: 'CREATED' }),
      listRegistrations: jest.fn().mockResolvedValue([]),
      listTradeNames: jest.fn().mockResolvedValue([{ legalEntityId: LE_ID, tradeName: 'Acme Retail' }]),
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

  const CREATE_DTO = { code: 'acme', name: 'Acme Retail Private Limited', tradeName: 'Acme Retail', country: 'IN' };

  it('creates the party of a new legal entity with its trade name inside the create', async () => {
    const created = await service.create(ORG_ID, CREATE_DTO as never);

    expect(domain.create).toHaveBeenCalledWith(ORG_ID, CREATE_DTO, expect.any(Function));
    expect(parties.ensure).toHaveBeenCalledWith({
      legalEntityId: LE_ID,
      name: 'Acme Retail Private Limited',
      countryCode: 'IN',
      fiscalYearStartMonth: 4,
      tradeName: 'Acme Retail',
    });
    expect(created).toMatchObject({ id: LE_ID, tradeName: 'Acme Retail' });
  });

  it('fails the create, leaving no party to remove, when commerce refuses the party', async () => {
    const refused = new Error('Trade Name Required');
    parties.ensure.mockRejectedValue(refused);

    await expect(service.create(ORG_ID, CREATE_DTO as never)).rejects.toBe(refused);
    expect(parties.delete).not.toHaveBeenCalled();
  });

  it('removes the party it made when the legal entity fails to commit', async () => {
    domain.create.mockImplementation(async (_orgId, _dto, afterInsert) => {
      await afterInsert(LEGAL_ENTITY);
      throw COMMIT_FAILED;
    });

    await expect(service.create(ORG_ID, CREATE_DTO as never)).rejects.toBe(COMMIT_FAILED);
    expect(parties.delete).toHaveBeenCalledWith(LE_ID);
  });

  it("still reports the commit's error when the party cannot be removed", async () => {
    domain.create.mockImplementation(async (_orgId, _dto, afterInsert) => {
      await afterInsert(LEGAL_ENTITY);
      throw COMMIT_FAILED;
    });
    parties.delete.mockRejectedValue(new Error('commerce down'));

    await expect(service.create(ORG_ID, CREATE_DTO as never)).rejects.toBe(COMMIT_FAILED);
  });

  it("gives the party the legal entity's resulting legal name and leaves its trade name", async () => {
    await service.update(LE_ID, { name: 'Acme Retail Limited' });

    expect(parties.ensure).toHaveBeenCalledWith({
      legalEntityId: LE_ID,
      name: 'Acme Retail Limited',
      countryCode: 'IN',
      fiscalYearStartMonth: 4,
      tradeName: undefined,
    });
    expect(parties.listTradeNames).not.toHaveBeenCalled();
  });

  it('changes only the trade name on the party', async () => {
    await service.update(LE_ID, { tradeName: 'Acme Stores' });

    expect(parties.ensure).toHaveBeenCalledWith({
      legalEntityId: LE_ID,
      name: 'Acme Retail Private Limited',
      countryCode: 'IN',
      fiscalYearStartMonth: 4,
      tradeName: 'Acme Stores',
    });
  });

  it('fails the update when commerce refuses the party, without touching it again', async () => {
    const refused = new Error('commerce down');
    parties.ensure.mockRejectedValue(refused);

    await expect(service.update(LE_ID, { name: 'Acme Retail Limited' })).rejects.toBe(refused);
    expect(parties.ensure).toHaveBeenCalledTimes(1);
  });

  it('restores the party when the update fails to commit', async () => {
    domain.update.mockImplementation(async (_id, dto, afterUpdate) => {
      await afterUpdate({ ...LEGAL_ENTITY, ...dto });
      throw COMMIT_FAILED;
    });

    await expect(service.update(LE_ID, { name: 'Acme Retail Limited', tradeName: 'Acme Stores' })).rejects.toBe(
      COMMIT_FAILED,
    );
    expect(parties.ensure).toHaveBeenLastCalledWith({
      legalEntityId: LE_ID,
      name: 'Acme Retail Private Limited',
      countryCode: 'IN',
      fiscalYearStartMonth: 4,
      tradeName: 'Acme Retail',
    });
  });

  it('gives the party the fiscal year start the legal entity now has', async () => {
    domain.update.mockImplementation(async (_id, dto, afterUpdate) => {
      await afterUpdate({ ...LEGAL_ENTITY, ...dto });
      return { success: true };
    });

    await service.update(LE_ID, { fiscalYearStart: 1 });

    expect(parties.ensure).toHaveBeenCalledWith({
      legalEntityId: LE_ID,
      name: 'Acme Retail Private Limited',
      countryCode: 'IN',
      fiscalYearStartMonth: 1,
      tradeName: undefined,
    });
  });

  it('leaves the party alone when neither the legal name, the country, the fiscal year nor the trade name changes', async () => {
    await service.update(LE_ID, { currencyCode: 'inr' });

    expect(domain.update).toHaveBeenCalledWith(LE_ID, { currencyCode: 'inr' });
    expect(parties.ensure).not.toHaveBeenCalled();
  });

  it('refuses a new currency, country or fiscal year start once the legal entity holds tax registrations (409)', async () => {
    parties.listRegistrations.mockResolvedValue([{ id: 'reg-1' }]);

    await expect(service.update(LE_ID, { currencyCode: 'usd' })).rejects.toBeInstanceOf(ConflictException);
    await expect(service.update(LE_ID, { country: 'AE' })).rejects.toBeInstanceOf(ConflictException);
    await expect(service.update(LE_ID, { fiscalYearStart: 1 })).rejects.toBeInstanceOf(ConflictException);
    expect(domain.update).not.toHaveBeenCalled();
  });

  it('takes the same currency, country and fiscal year start sent back with a registered legal entity', async () => {
    parties.listRegistrations.mockResolvedValue([{ id: 'reg-1' }]);

    await service.update(LE_ID, {
      name: 'Acme Retail Limited',
      currencyCode: 'inr',
      country: 'in',
      fiscalYearStart: 4,
    });

    expect(domain.update).toHaveBeenCalled();
  });

  it('removes the party inside the delete once the legal entity passes its checks', async () => {
    await service.remove(LE_ID);

    expect(domain.remove).toHaveBeenCalledWith(LE_ID, expect.any(Function));
    expect(parties.delete).toHaveBeenCalledWith(LE_ID);
  });
});
