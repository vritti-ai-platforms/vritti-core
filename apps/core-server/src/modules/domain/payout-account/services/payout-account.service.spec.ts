import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import type { PayoutAccountDetail } from '../repositories/payout-account.repository';
import { PayoutAccountDomainRepository } from '../repositories/payout-account.repository';
import { PayoutAccountDomainService } from './payout-account.service';

const ORG_ID = '019a0000-0000-7000-8000-000000000001';
const LE_ID = '019a0000-0000-7000-8000-000000000002';
const BANK_ID = '019a0000-0000-7000-8000-000000000003';
const CONFIG_ID = '019a0000-0000-7000-8000-000000000004';
const PAYOUT_ID = '019a0000-0000-7000-8000-000000000005';

const BANK = { id: BANK_ID, bankName: 'HDFC Bank', accountNumber: '123456789012' };
const DTO = { bankAccountId: BANK_ID, paymentGatewayConfigId: CONFIG_ID, gatewayAccountId: 'acc_Hx81aBcDeF' };

function detail(overrides: Partial<PayoutAccountDetail> = {}): PayoutAccountDetail {
  return {
    id: PAYOUT_ID,
    organizationId: ORG_ID,
    legalEntityId: LE_ID,
    paymentGatewayConfigId: CONFIG_ID,
    bankAccountId: BANK_ID,
    gatewayCode: 'razorpay',
    gatewayAccountId: DTO.gatewayAccountId,
    isMainAccount: false,
    createdAt: new Date('2026-12-01T00:00:00Z'),
    updatedAt: new Date('2026-12-01T00:00:00Z'),
    gateway: { id: CONFIG_ID, kind: 'ORG', gatewayCode: 'razorpay' },
    payoutChannelCount: 0,
    ...overrides,
  };
}

describe('PayoutAccountDomainService holds', () => {
  let service: PayoutAccountDomainService;
  let repository: {
    findConflicts: jest.Mock;
    create: jest.Mock;
    delete: jest.Mock;
    findDetailById: jest.Mock;
    transaction: jest.Mock;
  };
  let steps: string[];

  beforeEach(async () => {
    steps = [];
    repository = {
      findConflicts: jest.fn().mockResolvedValue({ gatewayCodeTaken: false, gatewayAccountHolder: null }),
      create: jest.fn().mockImplementation(async () => {
        steps.push('insert');
        return detail();
      }),
      delete: jest.fn().mockImplementation(async () => {
        steps.push('delete');
      }),
      findDetailById: jest.fn().mockResolvedValue(detail()),
      transaction: jest.fn().mockImplementation(async (run: () => Promise<unknown>) => {
        steps.push('begin');
        const result = await run();
        steps.push('commit');
        return result;
      }),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [PayoutAccountDomainService, { provide: PayoutAccountDomainRepository, useValue: repository }],
    }).compile();
    service = moduleRef.get(PayoutAccountDomainService);
  });

  it('holds the bank account for the new payout account inside the insert transaction', async () => {
    const hold = jest.fn().mockImplementation(async () => {
      steps.push('hold');
    });

    const result = await service.create(
      ORG_ID,
      { legalEntityId: LE_ID, gatewayCode: 'razorpay', bank: BANK },
      DTO,
      false,
      hold,
    );

    expect(hold).toHaveBeenCalledWith(PAYOUT_ID);
    expect(steps).toEqual(['begin', 'insert', 'hold', 'commit']);
    expect(result.data.bankAccount).toEqual({ id: BANK_ID, bankName: 'HDFC Bank', accountNumberLast4: '9012' });
  });

  it('fails the create without committing when commerce refuses the hold', async () => {
    const refused = new Error('Invalid Bank Account');
    const hold = jest.fn().mockRejectedValue(refused);

    await expect(
      service.create(ORG_ID, { legalEntityId: LE_ID, gatewayCode: 'razorpay', bank: BANK }, DTO, false, hold),
    ).rejects.toBe(refused);
    expect(steps).toEqual(['begin', 'insert']);
    expect(repository.findDetailById).not.toHaveBeenCalled();
  });

  it('releases the hold inside the delete transaction', async () => {
    const release = jest.fn().mockImplementation(async () => {
      steps.push('release');
    });

    await service.delete(detail(), release);

    expect(steps).toEqual(['begin', 'delete', 'release', 'commit']);
  });

  it('keeps the payout account when the hold cannot be released', async () => {
    const release = jest.fn().mockRejectedValue(new Error('commerce down'));

    await expect(service.delete(detail(), release)).rejects.toThrow('commerce down');
    expect(steps).not.toContain('commit');
  });

  it('refuses to remove a payout account a payout channel has switched on, without releasing its hold', async () => {
    const release = jest.fn();

    await expect(service.delete(detail({ payoutChannelCount: 1 }), release)).rejects.toMatchObject({
      status: 409,
    });
    expect(release).not.toHaveBeenCalled();
    expect(repository.delete).not.toHaveBeenCalled();
  });
});
