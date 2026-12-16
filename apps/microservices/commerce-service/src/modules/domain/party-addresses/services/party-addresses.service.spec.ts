import 'reflect-metadata';
import type { PartyFunctionsDomainService } from '@domain/party-functions/services/party-functions.service';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { PartyAddressesDomainRepository } from '../repositories/party-addresses.repository';
import { PartyAddressesDomainService } from './party-addresses.service';

beforeAll(() => Logger.overrideLogger(false));

// A service over a party that already has one address on record
function setup() {
  const repository = {
    countByParty: jest.fn().mockResolvedValue(1),
    findById: jest.fn().mockResolvedValue({ id: 'address-1', partyId: 'party-1' }),
    add: jest.fn((row: object) =>
      Promise.resolve({ id: 'address-2', isActive: true, functions: [], createdAt: new Date(), ...row }),
    ),
    update: jest.fn().mockResolvedValue(undefined),
  };
  const database = { runInTransaction: (work: () => Promise<unknown>) => work() };
  const functionsService = { syncEntityFunctions: jest.fn() };
  const service = new PartyAddressesDomainService(
    database as unknown as PrimaryDatabaseService,
    repository as unknown as PartyAddressesDomainRepository,
    functionsService as unknown as PartyFunctionsDomainService,
  );
  return { service, repository };
}

describe('PartyAddressesDomainService', () => {
  it('stores the address checked: trimmed, the region as its country lists it, the postal code upper-cased', async () => {
    const { service, repository } = setup();
    await service.add('party-1', {
      address: { countryCode: 'gb', line1: ' 10 Downing St ', city: 'London', postalCode: 'sw1a 2aa' },
    });
    expect(repository.add).toHaveBeenCalledWith({
      partyId: 'party-1',
      address: { countryCode: 'GB', line1: '10 Downing St', city: 'London', postalCode: 'SW1A 2AA' },
    });
  });

  it('takes a region by its name in any case and stores the listed value', async () => {
    const { service, repository } = setup();
    await service.add('party-1', {
      address: { countryCode: 'IN', line1: '12 MG Road', city: 'Hyderabad', region: 'telangana', postalCode: '500081' },
    });
    expect(repository.add).toHaveBeenCalledWith(
      expect.objectContaining({ address: expect.objectContaining({ region: 'Telangana' }) }),
    );
  });

  it('refuses an address missing a part its country requires, on that part', async () => {
    const { service, repository } = setup();
    await expect(
      service.add('party-1', { address: { countryCode: 'IN', line1: '12 MG Road', city: 'Hyderabad' } }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        errors: expect.arrayContaining([expect.objectContaining({ field: 'address.postalCode' })]),
      }),
    });
    expect(repository.add).not.toHaveBeenCalled();
  });

  it('refuses a postal code from another region', async () => {
    const { service, repository } = setup();
    await expect(
      service.update('address-1', {
        address: {
          countryCode: 'IN',
          line1: '12 MG Road',
          city: 'Hyderabad',
          region: 'Telangana',
          postalCode: '560008',
        },
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        errors: expect.arrayContaining([expect.objectContaining({ field: 'address.postalCode' })]),
      }),
    });
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('leaves the address as it is when only its functions change', async () => {
    const { service, repository } = setup();
    await service.update('address-1', { functions: [] });
    expect(repository.update).not.toHaveBeenCalled();
  });
});
