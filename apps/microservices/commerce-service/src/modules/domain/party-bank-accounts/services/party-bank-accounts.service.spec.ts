import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { PartyBankAccountsDomainRepository } from '../repositories/party-bank-accounts.repository';
import { PartyBankAccountsDomainService } from './party-bank-accounts.service';

beforeAll(() => Logger.overrideLogger(false));

const account = {
  id: 'bank-1',
  partyId: 'party-le',
  legalEntityId: 'le-1',
  accountName: 'Acme Retail',
  countryCode: 'IN',
  currencyCode: 'INR',
  accountNumber: '123456789012',
  iban: null,
  bankCode: 'HDFC0001234',
  swiftCode: null,
  bankName: 'HDFC Bank',
  branchName: null,
  upiId: null,
  isPrimary: false,
  isActive: true,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  updatedAt: new Date('2026-12-01T00:00:00Z'),
};
const payoutHold = {
  holderType: 'PAYOUT_ACCOUNT',
  holderId: 'payout-1',
  bankAccountId: 'bank-1',
  gatewayCode: 'razorpay',
};
const channelHold = { holderType: 'PAYOUT_CHANNEL', holderId: 'channel-1', bankAccountId: 'bank-1', gatewayCode: null };

function serviceWith(repository: Record<string, jest.Mock>) {
  const database = { runInTransaction: jest.fn((run: () => Promise<unknown>) => run()) };
  return new PartyBankAccountsDomainService(
    database as unknown as PrimaryDatabaseService,
    repository as unknown as PartyBankAccountsDomainRepository,
  );
}

describe('PartyBankAccountsDomainService payout holds', () => {
  it('refuses deleting an account a payout holds, naming the gateway', async () => {
    const remove = jest.fn();
    const service = serviceWith({
      findById: jest.fn().mockResolvedValue(account),
      findHolds: jest.fn().mockResolvedValue([payoutHold, channelHold]),
      delete: remove,
    });
    await expect(service.delete('bank-1')).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({
        label: 'Used For Payouts',
        detail: expect.stringContaining('via razorpay and by 1 payout scope'),
      }),
    });
    expect(remove).not.toHaveBeenCalled();
  });

  it('refuses retiring a held account but lets it be activated', async () => {
    const update = jest.fn();
    const service = serviceWith({
      findById: jest.fn().mockResolvedValue(account),
      findHolds: jest.fn().mockResolvedValue([payoutHold]),
      update,
    });
    await expect(service.setActive('bank-1', false)).rejects.toMatchObject({ status: 409 });
    await service.setActive('bank-1', true);
    expect(update).toHaveBeenCalledWith('bank-1', { isActive: true });
  });

  it('deletes an account nothing holds', async () => {
    const remove = jest.fn();
    const service = serviceWith({
      findById: jest.fn().mockResolvedValue(account),
      findHolds: jest.fn().mockResolvedValue([]),
      delete: remove,
    });
    await service.delete('bank-1');
    expect(remove).toHaveBeenCalledWith('bank-1');
  });

  it('holds an active account of the payout legal entity', async () => {
    const upsertHold = jest.fn();
    const service = serviceWith({ findLegalEntityAccountById: jest.fn().mockResolvedValue(account), upsertHold });
    await service.placeHold({ ...payoutHold, holderType: 'PAYOUT_ACCOUNT', legalEntityId: 'le-1' });
    expect(upsertHold).toHaveBeenCalledWith({
      bankAccountId: 'bank-1',
      holderType: 'PAYOUT_ACCOUNT',
      holderId: 'payout-1',
      gatewayCode: 'razorpay',
    });
  });

  it('refuses holding a missing, retired or other legal entity account', async () => {
    const upsertHold = jest.fn();
    const hold = {
      holderType: 'PAYOUT_CHANNEL' as const,
      holderId: 'channel-1',
      bankAccountId: 'bank-1',
      legalEntityId: 'le-1',
    };
    const missing = serviceWith({ findLegalEntityAccountById: jest.fn().mockResolvedValue(undefined), upsertHold });
    const retired = serviceWith({
      findLegalEntityAccountById: jest.fn().mockResolvedValue({ ...account, isActive: false }),
      upsertHold,
    });
    const other = serviceWith({
      findLegalEntityAccountById: jest.fn().mockResolvedValue({ ...account, legalEntityId: 'le-2' }),
      upsertHold,
    });
    for (const service of [missing, retired, other]) {
      await expect(service.placeHold(hold)).rejects.toMatchObject({
        status: 400,
        response: expect.objectContaining({ label: 'Invalid Bank Account' }),
      });
    }
    expect(upsertHold).not.toHaveBeenCalled();
  });
});
