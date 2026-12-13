import 'reflect-metadata';
import { BankAccountHolderTypeValues } from '@commerce/legal-entity-parties/dto/request/bank-account-hold';
import { AppDomainRepository } from '@domain/app/repositories/app.repository';
import { LegalEntityDomainRepository } from '@domain/legal-entity/repositories/legal-entity.repository';
import { PayoutAccountDomainService } from '@domain/payout-account/services/payout-account.service';
import { PayoutChannelDomainService } from '@domain/payout-channel/services/payout-channel.service';
import { SiteDomainRepository } from '@domain/site/repositories/site.repository';
import { Test } from '@nestjs/testing';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import { PayoutChannelService } from './payout-channel-api.service';

const ORG_ID = '019a0000-0000-7000-8000-000000000001';
const LE_ID = '019a0000-0000-7000-8000-000000000002';
const OTHER_LE_ID = '019a0000-0000-7000-8000-000000000009';
const BANK_ID = '019a0000-0000-7000-8000-000000000003';
const CHANNEL_ID = '019a0000-0000-7000-8000-000000000006';

const BANK = { id: BANK_ID, legalEntityId: LE_ID, bankName: 'HDFC Bank', accountNumber: '123456789012' };

describe('PayoutChannelService (bank accounts in commerce)', () => {
  let service: PayoutChannelService;
  let parties: { findBankAccountForPayout: jest.Mock; placeHold: jest.Mock; releaseHold: jest.Mock };
  let domain: { create: jest.Mock; requireById: jest.Mock; changeBankAccount: jest.Mock; delete: jest.Mock };

  beforeEach(async () => {
    parties = {
      findBankAccountForPayout: jest.fn().mockResolvedValue(BANK),
      placeHold: jest.fn().mockResolvedValue({ success: true }),
      releaseHold: jest.fn().mockResolvedValue({ success: true }),
    };
    domain = {
      create: jest.fn().mockImplementation(async (_org, _scope, _bank, hold) => {
        await hold(CHANNEL_ID);
        return { success: true, message: 'ok' };
      }),
      requireById: jest.fn().mockResolvedValue({ id: CHANNEL_ID, legalEntityId: LE_ID, bankAccountId: 'old' }),
      changeBankAccount: jest.fn().mockImplementation(async (_existing, _bankAccountId, hold) => {
        await hold();
        return { success: true, message: 'ok' };
      }),
      delete: jest.fn().mockImplementation(async (_existing, release) => {
        await release();
        return { success: true, message: 'ok' };
      }),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        PayoutChannelService,
        { provide: PayoutChannelDomainService, useValue: domain },
        { provide: PayoutAccountDomainService, useValue: {} },
        { provide: LegalEntityPartiesGatewayService, useValue: parties },
        { provide: LegalEntityDomainRepository, useValue: {} },
        { provide: SiteDomainRepository, useValue: {} },
        { provide: AppDomainRepository, useValue: {} },
      ],
    }).compile();
    service = moduleRef.get(PayoutChannelService);
  });

  it("scopes a new channel to the bank account's legal entity in commerce and holds the account for it", async () => {
    await service.create(ORG_ID, { bankAccountId: BANK_ID });

    expect(domain.create).toHaveBeenCalledWith(
      ORG_ID,
      { legalEntityId: LE_ID, siteId: null, appId: null, channel: null },
      BANK,
      expect.any(Function),
    );
    expect(parties.placeHold).toHaveBeenCalledWith({
      holderType: BankAccountHolderTypeValues.PAYOUT_CHANNEL,
      holderId: CHANNEL_ID,
      bankAccountId: BANK_ID,
      legalEntityId: LE_ID,
    });
  });

  it('moves the hold with the channel to its new bank account', async () => {
    await service.update(CHANNEL_ID, { bankAccountId: BANK_ID });

    expect(domain.changeBankAccount).toHaveBeenCalled();
    expect(parties.placeHold).toHaveBeenCalledWith(
      expect.objectContaining({ holderId: CHANNEL_ID, bankAccountId: BANK_ID }),
    );
  });

  it("refuses another legal entity's bank account without touching the channel or its hold", async () => {
    parties.findBankAccountForPayout.mockResolvedValue({ ...BANK, legalEntityId: OTHER_LE_ID });

    await expect(service.update(CHANNEL_ID, { bankAccountId: BANK_ID })).rejects.toMatchObject({ status: 400 });
    expect(domain.changeBankAccount).not.toHaveBeenCalled();
    expect(parties.placeHold).not.toHaveBeenCalled();
  });

  it('releases the channel hold when it is removed', async () => {
    await service.delete(CHANNEL_ID);

    expect(parties.releaseHold).toHaveBeenCalledWith(BankAccountHolderTypeValues.PAYOUT_CHANNEL, CHANNEL_ID);
  });
});
