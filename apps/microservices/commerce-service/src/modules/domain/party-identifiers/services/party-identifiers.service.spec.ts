import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { PartyIdentifiersDomainRepository } from '../repositories/party-identifiers.repository';
import { PartyIdentifiersDomainService } from './party-identifiers.service';

beforeAll(() => Logger.overrideLogger(false));

// A service whose party is of a type in a country, with nothing on record yet
function adding(partyType: 'PERSON' | 'COMPANY', countryCode: string) {
  const add = jest.fn((row: object) =>
    Promise.resolve({
      id: 'id-1',
      isActive: true,
      verifiedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...row,
    }),
  );
  const repository = {
    findParty: jest.fn().mockResolvedValue({ partyType, countryCode }),
    findByTypeValue: jest.fn().mockResolvedValue(undefined),
    add,
  };
  return { service: new PartyIdentifiersDomainService(repository as unknown as PartyIdentifiersDomainRepository), add };
}

describe('PartyIdentifiersDomainService add', () => {
  it("stores a PAN in its tidy form after checking it against the party's country", async () => {
    const { service, add } = adding('PERSON', 'IN');
    await service.add('party-1', { idType: 'PAN', idValue: 'aazfp 5239k' });
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ idType: 'PAN', idValue: 'AAZFP5239K' }));
  });

  it('refuses a number that fails its format, on the value', async () => {
    const { service, add } = adding('PERSON', 'IN');
    await expect(service.add('party-1', { idType: 'AADHAAR', idValue: '2341 2341 2347' })).rejects.toMatchObject({
      response: expect.objectContaining({ errors: [expect.objectContaining({ field: 'idValue' })] }),
    });
    expect(add).not.toHaveBeenCalled();
  });

  it('refuses a type that does not identify the party in its country, or not that kind of party', async () => {
    await expect(
      adding('COMPANY', 'DE').service.add('p', { idType: 'PAN', idValue: 'AAZFP5239K' }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ errors: [expect.objectContaining({ field: 'idType' })] }),
    });
    await expect(
      adding('PERSON', 'US').service.add('p', { idType: 'EIN', idValue: '91-1144442' }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ errors: [expect.objectContaining({ field: 'idType' })] }),
    });
  });

  it('checks an LEI for a company in any country', async () => {
    const { service, add } = adding('COMPANY', 'OM');
    await service.add('party-1', { idType: 'LEI', idValue: '213800KUD8LAJWSQ9D15' });
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ idValue: '213800KUD8LAJWSQ9D15' }));
  });

  it('keeps a passport as typed for a person, and refuses one for a company', async () => {
    const person = adding('PERSON', 'GB');
    await person.service.add('party-1', { idType: 'PASSPORT', idValue: ' 123456789 ' });
    expect(person.add).toHaveBeenCalledWith(expect.objectContaining({ idValue: '123456789' }));
    await expect(adding('COMPANY', 'GB').service.add('p', { idType: 'PASSPORT', idValue: 'X1' })).rejects.toMatchObject(
      {
        response: expect.objectContaining({ label: 'Invalid Identifier' }),
      },
    );
  });
});
