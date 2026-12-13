import 'reflect-metadata';
import { BankAccountHolderTypeValues } from '@commerce/legal-entity-parties/dto/request/bank-account-hold';
import { PaymentGatewayConfigDomainService } from '@domain/payment-gateway-config/services/payment-gateway-config.service';
import { PayoutAccountDomainService } from '@domain/payout-account/services/payout-account.service';
import { Test } from '@nestjs/testing';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import { PaymentGatewaysGatewayService } from '@/modules/payments-gateway/gateways/services/payment-gateways-gateway.service';
import { PayoutAccountService } from './payout-account-api.service';

const ORG_ID = '019a0000-0000-7000-8000-000000000001';
const LE_ID = '019a0000-0000-7000-8000-000000000002';
const BANK_ID = '019a0000-0000-7000-8000-000000000003';
const CONFIG_ID = '019a0000-0000-7000-8000-000000000004';
const PAYOUT_ID = '019a0000-0000-7000-8000-000000000005';

const BANK = {
  id: BANK_ID,
  legalEntityId: LE_ID,
  accountName: 'Acme Retail Pvt Ltd',
  accountNumber: '123456789012',
  bankCode: 'HDFC0001234',
  bankName: 'HDFC Bank',
};
const CONFIG = { id: CONFIG_ID, gatewayCode: 'easebuzz', gatewayAccountId: 'main_1', kind: 'ORG' };
const DTO = { bankAccountId: BANK_ID, paymentGatewayConfigId: CONFIG_ID, gatewayAccountId: 'main_1' };

describe('PayoutAccountService (bank accounts in commerce)', () => {
  let service: PayoutAccountService;
  let parties: { findBankAccountForPayout: jest.Mock; placeHold: jest.Mock; releaseHold: jest.Mock };
  let domain: { create: jest.Mock; requireById: jest.Mock; delete: jest.Mock };

  beforeEach(async () => {
    parties = {
      findBankAccountForPayout: jest.fn().mockResolvedValue(BANK),
      placeHold: jest.fn().mockResolvedValue({ success: true }),
      releaseHold: jest.fn().mockResolvedValue({ success: true }),
    };
    domain = {
      create: jest.fn().mockImplementation(async (_org, _target, _dto, _main, hold) => {
        await hold(PAYOUT_ID);
        return { success: true, message: 'ok' };
      }),
      requireById: jest.fn().mockResolvedValue({ id: PAYOUT_ID }),
      delete: jest.fn().mockImplementation(async (_existing, release) => {
        await release();
        return { success: true, message: 'ok' };
      }),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        PayoutAccountService,
        { provide: PayoutAccountDomainService, useValue: domain },
        { provide: PaymentGatewayConfigDomainService, useValue: { findById: jest.fn().mockResolvedValue(CONFIG) } },
        { provide: PaymentGatewaysGatewayService, useValue: { supportsSplit: jest.fn().mockResolvedValue(true) } },
        { provide: LegalEntityPartiesGatewayService, useValue: parties },
      ],
    }).compile();
    service = moduleRef.get(PayoutAccountService);
  });

  it("validates the bank account in commerce and holds it for the new payout account under the bank's legal entity", async () => {
    await service.create(ORG_ID, DTO);

    expect(parties.findBankAccountForPayout).toHaveBeenCalledWith(BANK_ID);
    expect(domain.create).toHaveBeenCalledWith(
      ORG_ID,
      { legalEntityId: LE_ID, gatewayCode: 'easebuzz', bank: BANK },
      DTO,
      true,
      expect.any(Function),
    );
    expect(parties.placeHold).toHaveBeenCalledWith({
      holderType: BankAccountHolderTypeValues.PAYOUT_ACCOUNT,
      holderId: PAYOUT_ID,
      bankAccountId: BANK_ID,
      legalEntityId: LE_ID,
      gatewayCode: 'easebuzz',
    });
  });

  it('stores nothing when commerce refuses the bank account', async () => {
    parties.findBankAccountForPayout.mockRejectedValue(
      new BadRequestException({ label: 'Invalid Bank Account', detail: 'Inactive.' }),
    );

    await expect(service.create(ORG_ID, DTO)).rejects.toMatchObject({ status: 400 });
    expect(domain.create).not.toHaveBeenCalled();
    expect(parties.placeHold).not.toHaveBeenCalled();
  });

  it('releases the payout account hold when it is removed', async () => {
    await service.delete(PAYOUT_ID);

    expect(parties.releaseHold).toHaveBeenCalledWith(BankAccountHolderTypeValues.PAYOUT_ACCOUNT, PAYOUT_ID);
  });
});
