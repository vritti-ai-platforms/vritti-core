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
  firstName: null,
  lastName: null,
};
const outsideParty = { ...legalEntityParty, id: 'party-out', legalEntityId: null };

function serviceWith(repository: Record<string, jest.Mock>) {
  const database = { runInTransaction: jest.fn((run: () => Promise<unknown>) => run()) };
  return new PartiesDomainService(
    database as unknown as PrimaryDatabaseService,
    repository as unknown as PartiesDomainRepository,
    {} as PartyTaxRegistrationsDomainRepository,
    { upsertPrimary: jest.fn() } as unknown as PartyCommunicationsDomainService,
    { upsertWebsite: jest.fn() } as unknown as PartySocialProfilesDomainService,
  );
}

describe('PartiesDomainService legal entity party ensure', () => {
  const ensure = { legalEntityId: 'le-1', name: 'Acme Retail Pvt Ltd', countryCode: 'IN' };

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
    expect(update).toHaveBeenCalledWith('party-le', { legalName: 'Acme Retail Limited', countryCode: 'IN' });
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
      displayName: 'Acme Stores',
    });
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
