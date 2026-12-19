import 'reflect-metadata';
import type { PartyCommunicationsDomainService } from '@domain/party-communications/services/party-communications.service';
import type { PartySocialProfilesDomainService } from '@domain/party-social-profiles/services/party-social-profiles.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { PartiesDomainRepository } from '../repositories/parties.repository';
import type { PartyTaxRegistrationsDomainRepository } from '../repositories/party-tax-registrations.repository';
import { LegalEntityPartyOutcomeValues, PartiesDomainService } from './parties.service';

beforeAll(() => Logger.overrideLogger(false));

const legalEntityParty = {
  id: 'party-le',
  partyType: 'COMPANY',
  displayName: 'Acme Retail',
  legalName: 'Acme Retail Pvt Ltd',
  countryCode: 'IN',
  legalEntityId: 'le-1',
  fiscalYearStartMonth: 4,
  firstName: null,
  lastName: null,
};
const outsideParty = { ...legalEntityParty, id: 'party-out', legalEntityId: null };

function serviceWith(repository: Record<string, jest.Mock>, registrations: Record<string, jest.Mock> = {}) {
  const database = { runInTransaction: jest.fn((run: () => Promise<unknown>) => run()) };
  return new PartiesDomainService(
    database as unknown as PrimaryDatabaseService,
    repository as unknown as PartiesDomainRepository,
    registrations as unknown as PartyTaxRegistrationsDomainRepository,
    { upsertPrimary: jest.fn() } as unknown as PartyCommunicationsDomainService,
    { upsertWebsite: jest.fn() } as unknown as PartySocialProfilesDomainService,
  );
}

describe('PartiesDomainService legal entity party ensure', () => {
  const ensure = { legalEntityId: 'le-1', name: 'Acme Retail Pvt Ltd', countryCode: 'IN', fiscalYearStartMonth: 4 };

  it('creates the party with the legal entity name as its legal name and the trade name as its name', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'party-new' });
    const service = serviceWith({ findByLegalEntityId: jest.fn().mockResolvedValue(undefined), create });
    await expect(service.ensureLegalEntityParty({ ...ensure, tradeName: 'Acme Retail' })).resolves.toEqual({
      partyId: 'party-new',
      outcome: LegalEntityPartyOutcomeValues.CREATED,
    });
    expect(create).toHaveBeenCalledWith({
      partyType: 'COMPANY',
      displayName: 'Acme Retail',
      legalName: 'Acme Retail Pvt Ltd',
      countryCode: 'IN',
      legalEntityId: 'le-1',
      fiscalYearStartMonth: 4,
    });
  });

  it('refuses creating the party without a trade name', async () => {
    const create = jest.fn();
    const service = serviceWith({ findByLegalEntityId: jest.fn().mockResolvedValue(undefined), create });
    await expect(service.ensureLegalEntityParty(ensure)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Trade Name Required' }),
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('changes nothing when the party already mirrors the legal entity', async () => {
    const create = jest.fn();
    const update = jest.fn();
    const service = serviceWith({
      findByLegalEntityId: jest.fn().mockResolvedValue(legalEntityParty),
      create,
      update,
    });
    await expect(service.ensureLegalEntityParty({ ...ensure, tradeName: 'Acme Retail' })).resolves.toEqual({
      partyId: 'party-le',
      outcome: LegalEntityPartyOutcomeValues.UNCHANGED,
    });
    await expect(service.ensureLegalEntityParty(ensure)).resolves.toEqual({
      partyId: 'party-le',
      outcome: LegalEntityPartyOutcomeValues.UNCHANGED,
    });
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('follows a renamed legal entity with its legal name and keeps its trade name', async () => {
    const update = jest.fn();
    const service = serviceWith({ findByLegalEntityId: jest.fn().mockResolvedValue(legalEntityParty), update });
    await expect(service.ensureLegalEntityParty({ ...ensure, name: 'Acme Retail Limited' })).resolves.toEqual({
      partyId: 'party-le',
      outcome: LegalEntityPartyOutcomeValues.UPDATED,
    });
    expect(update).toHaveBeenCalledWith('party-le', {
      legalName: 'Acme Retail Limited',
      countryCode: 'IN',
      fiscalYearStartMonth: 4,
    });
    expect(update.mock.calls[0][1]).not.toHaveProperty('displayName');
  });

  it('changes only the trade name when that is all that differs', async () => {
    const update = jest.fn();
    const service = serviceWith({ findByLegalEntityId: jest.fn().mockResolvedValue(legalEntityParty), update });
    await expect(service.ensureLegalEntityParty({ ...ensure, tradeName: 'Acme Stores' })).resolves.toEqual({
      partyId: 'party-le',
      outcome: LegalEntityPartyOutcomeValues.UPDATED,
    });
    expect(update).toHaveBeenCalledWith('party-le', {
      legalName: 'Acme Retail Pvt Ltd',
      countryCode: 'IN',
      fiscalYearStartMonth: 4,
      displayName: 'Acme Stores',
    });
  });

  it('follows a legal entity whose fiscal year now starts in another month', async () => {
    const update = jest.fn();
    const service = serviceWith({ findByLegalEntityId: jest.fn().mockResolvedValue(legalEntityParty), update });
    await expect(service.ensureLegalEntityParty({ ...ensure, fiscalYearStartMonth: 1 })).resolves.toEqual({
      partyId: 'party-le',
      outcome: LegalEntityPartyOutcomeValues.UPDATED,
    });
    expect(update).toHaveBeenCalledWith('party-le', {
      legalName: 'Acme Retail Pvt Ltd',
      countryCode: 'IN',
      fiscalYearStartMonth: 1,
    });
  });
});

describe('PartiesDomainService legal entity seller', () => {
  const siteAddress = { countryCode: 'IN', line1: '1 Main Road', city: 'Hyderabad', region: 'Telangana' };

  it("sells under the registration and address it holds in the site's region", async () => {
    const findActiveForRegion = jest.fn().mockResolvedValue({ id: 'reg-ts' });
    const findActiveAddressInRegion = jest.fn().mockResolvedValue({ address: { countryCode: 'IN', line1: 'HQ' } });
    const service = serviceWith(
      { findByLegalEntityId: jest.fn().mockResolvedValue(legalEntityParty), findActiveAddressInRegion },
      { findActiveForRegion },
    );
    await expect(service.findLegalEntitySeller('le-1', siteAddress)).resolves.toEqual({
      partyId: 'party-le',
      fiscalYearStartMonth: 4,
      registrationId: 'reg-ts',
      address: { countryCode: 'IN', line1: 'HQ' },
    });
    expect(findActiveForRegion).toHaveBeenCalledWith('party-le', 'IN', 'Telangana');
    expect(findActiveAddressInRegion).toHaveBeenCalledWith('party-le', 'IN', 'Telangana');
  });

  it('sells without a registration or address where it holds none', async () => {
    const service = serviceWith(
      {
        findByLegalEntityId: jest.fn().mockResolvedValue(legalEntityParty),
        findActiveAddressInRegion: jest.fn().mockResolvedValue(undefined),
      },
      { findActiveForRegion: jest.fn().mockResolvedValue(undefined) },
    );
    await expect(service.findLegalEntitySeller('le-1', siteAddress)).resolves.toMatchObject({
      registrationId: null,
      address: null,
    });
  });

  it('refuses a legal entity whose business details are not set up', async () => {
    const service = serviceWith({ findByLegalEntityId: jest.fn().mockResolvedValue(undefined) });
    await expect(service.findLegalEntitySeller('le-1', siteAddress)).rejects.toMatchObject({ status: 404 });
  });
});

describe('PartiesDomainService legal entity party guards', () => {
  it('refuses deleting a legal entity party', async () => {
    const remove = jest.fn();
    const service = serviceWith({ findById: jest.fn().mockResolvedValue(legalEntityParty), delete: remove });
    await expect(service.delete('party-le')).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({ label: 'Your Legal Entity' }),
    });
    expect(remove).not.toHaveBeenCalled();
  });

  it("refuses changing a legal entity party's legal name or moving it to another country", async () => {
    const update = jest.fn();
    const service = serviceWith({ findById: jest.fn().mockResolvedValue(legalEntityParty), update });
    await expect(service.update('party-le', { legalName: 'Other Pvt Ltd' })).rejects.toMatchObject({
      status: 400,
      response: expect.objectContaining({ errors: [{ field: 'legalName', message: 'Set by the legal entity' }] }),
    });
    await expect(service.update('party-le', { countryCode: 'OM' })).rejects.toMatchObject({
      status: 400,
      response: expect.objectContaining({ errors: [{ field: 'countryCode', message: 'Set by the legal entity' }] }),
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('lets a legal entity party change its trade name while keeping its legal name', async () => {
    const update = jest.fn();
    const service = serviceWith({ findById: jest.fn().mockResolvedValue(legalEntityParty), update });
    await service.update('party-le', { displayName: 'Acme Stores', legalName: 'Acme Retail Pvt Ltd' });
    expect(update).toHaveBeenCalledWith('party-le', { displayName: 'Acme Stores', legalName: 'Acme Retail Pvt Ltd' });
  });

  it('still renames and deletes outside parties', async () => {
    const update = jest.fn();
    const remove = jest.fn();
    const service = serviceWith({
      findById: jest.fn().mockResolvedValue(outsideParty),
      update,
      delete: remove,
      isReferencedBySupplier: jest.fn().mockResolvedValue(false),
    });
    await service.update('party-out', { displayName: 'Other' });
    await service.delete('party-out');
    expect(update).toHaveBeenCalled();
    expect(remove).toHaveBeenCalledWith('party-out');
  });

  it('refuses removing a legal entity party a supplier record stands on', async () => {
    const service = serviceWith({
      findByLegalEntityId: jest.fn().mockResolvedValue(legalEntityParty),
      isReferencedBySupplier: jest.fn().mockResolvedValue(true),
    });
    await expect(service.deleteLegalEntityParty('le-1')).rejects.toMatchObject({ status: 409 });
  });

  it('refuses a profile detail of another party as missing', async () => {
    const service = serviceWith({ ownsDetail: jest.fn().mockResolvedValue(false) });
    await expect(service.assertOwnsDetail('party-le', 'ADDRESS', 'addr-1')).rejects.toMatchObject({ status: 404 });
  });
});

describe('PartiesDomainService tax registrations', () => {
  const telangana = { id: 'jur-ts', name: 'Telangana', countryCode: 'IN', regionCode: '36' };
  const karnataka = { id: 'jur-ka', name: 'Karnataka', countryCode: 'IN', regionCode: '29' };

  // A service whose party exists, with the jurisdiction picked (if any) and the ones found by region code
  function registering(picked: object | null, byRegion: Record<string, object>) {
    const create = jest.fn((row: object) =>
      Promise.resolve({ id: 'reg-1', createdAt: new Date(), updatedAt: new Date(), ...row }),
    );
    const service = serviceWith(
      {
        findById: jest.fn().mockResolvedValue(outsideParty),
        findJurisdictionInCountryOrThrow: jest.fn().mockResolvedValue(picked),
        findJurisdictionByRegionCode: jest.fn((_country: string, region: string) => Promise.resolve(byRegion[region])),
      },
      { assertNoConflicts: jest.fn(), create },
    );
    return { service, create };
  }

  it("stores a GSTIN in its tidy form, placed in its state's jurisdiction when none was picked", async () => {
    const { service, create } = registering(null, { '36': telangana });
    await service.createRegistration('party-out', {
      countryCode: 'IN',
      registrationType: 'GSTIN',
      registrationNumber: '36 aazfp5239k1zd',
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ registrationNumber: '36AAZFP5239K1ZD', jurisdictionId: 'jur-ts' }),
    );
  });

  it('refuses a GSTIN placed in a state other than the one it names', async () => {
    const { service, create } = registering(karnataka, { '36': telangana });
    await expect(
      service.createRegistration('party-out', {
        countryCode: 'IN',
        jurisdictionId: 'jur-ka',
        registrationType: 'GSTIN',
        registrationNumber: '36AAZFP5239K1ZD',
      }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Registered In Another Region' }) });
    expect(create).not.toHaveBeenCalled();
  });

  it('refuses a GSTIN whose state has no jurisdiction yet', async () => {
    const { service } = registering(null, {});
    await expect(
      service.createRegistration('party-out', {
        countryCode: 'IN',
        registrationType: 'GSTIN',
        registrationNumber: '36AAZFP5239K1ZD',
      }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Region Not Set Up' }) });
  });

  it('refuses a number with a typo on the number', async () => {
    const { service } = registering(null, { '36': telangana });
    await expect(
      service.createRegistration('party-out', {
        countryCode: 'IN',
        registrationType: 'GSTIN',
        registrationNumber: '36AAZFP5239K1ZE',
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Invalid Registration Number',
        errors: [expect.objectContaining({ field: 'registrationNumber' })],
      }),
    });
  });

  it("refuses a type that is not one of the country's tax registrations", async () => {
    const { service } = registering(null, {});
    await expect(
      service.createRegistration('party-out', {
        countryCode: 'DE',
        registrationType: 'GSTIN',
        registrationNumber: '36AAZFP5239K1ZD',
      }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Unknown Registration Type' }) });
  });

  it('stores a national VAT number with no jurisdiction, prefix kept', async () => {
    const { service, create } = registering(null, {});
    await service.createRegistration('party-out', {
      countryCode: 'DE',
      registrationType: 'VAT',
      registrationNumber: '136 695 976',
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ registrationNumber: 'DE136695976', jurisdictionId: null }),
    );
  });

  it('keeps an Other number as typed', async () => {
    const { service, create } = registering(null, {});
    await service.createRegistration('party-out', {
      countryCode: 'KE',
      registrationType: 'OTHER',
      registrationNumber: ' P051234567X ',
    });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ registrationNumber: 'P051234567X' }));
  });
});

describe('PartiesDomainService registration in use', () => {
  const telangana = { id: 'jur-ts', name: 'Telangana', countryCode: 'IN', regionCode: '36' };
  const existing = {
    id: 'reg-1',
    partyId: 'party-out',
    countryCode: 'IN',
    jurisdictionId: 'jur-ts',
    registrationNumber: '36AAZFP5239K1ZD',
    registrationType: 'GSTIN',
    isPrimary: true,
    isActive: true,
  };

  // A service holding one registration, named on documents or not
  function holding(onDocuments: boolean) {
    const update = jest.fn().mockResolvedValue(undefined);
    const service = serviceWith(
      {
        findJurisdictionInCountryOrThrow: jest.fn().mockResolvedValue(telangana),
        findJurisdictionByRegionCode: jest.fn().mockResolvedValue(telangana),
      },
      {
        findById: jest.fn().mockResolvedValue(existing),
        assertNoConflicts: jest.fn(),
        isOnDocuments: jest.fn().mockResolvedValue(onDocuments),
        update,
      },
    );
    return { service, update };
  }

  it('refuses a new number for a registration a document names (409)', async () => {
    const { service, update } = holding(true);
    await expect(
      service.updateRegistration('reg-1', { registrationNumber: '36 aazfp5239k1zd' }, false),
    ).resolves.toBeDefined();
    await expect(
      service.updateRegistration('reg-1', { registrationNumber: '36AABCU9603R1ZO' }, false),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        label: 'Registration In Use',
        errors: [expect.objectContaining({ field: 'registrationNumber' })],
      }),
    });
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('refuses a new number for a registration a site trades under, though no document names it (409)', async () => {
    const { service } = holding(false);
    await expect(
      service.updateRegistration('reg-1', { registrationNumber: '36AABCU9603R1ZO' }, true),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: 'Registration In Use' }) });
  });

  it('changes the number of a registration nothing uses, and the flags of one in use', async () => {
    const { service, update } = holding(false);
    await service.updateRegistration('reg-1', { registrationNumber: '36AABCU9603R1ZO' }, false);
    const inUse = holding(true);
    await inUse.service.updateRegistration('reg-1', { eInvoicingRequired: true }, true);
    expect(update).toHaveBeenCalledTimes(1);
    expect(inUse.update).toHaveBeenCalledWith('reg-1', expect.objectContaining({ eInvoicingRequired: true }));
  });
});
