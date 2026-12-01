import 'reflect-metadata';
import type { PurchaseOrderScheduleLinesDomainRepository } from '@domain/purchase-order-items/repositories/purchase-order-schedule-lines.repository';
import { PurchaseOrderScheduleLinesDomainService } from '@domain/purchase-order-items/services/purchase-order-schedule-lines.service';
import type {
  PurchaseFulfilmentFacts,
  PurchaseRow,
  PurchasesDomainRepository,
} from '@domain/purchases/repositories/purchases.repository';
import type { PurchasesDomainService } from '@domain/purchases/services/purchases.service';
import { Logger } from '@nestjs/common';
import { PurchaseProgressService } from './purchase-progress.service';

beforeAll(() => Logger.overrideLogger(false));

const purchase = (id: string): PurchaseRow =>
  ({ id, purchaseNumber: `PUR-${id}`, purchasingOrganizationId: 'po-org-1' }) as PurchaseRow;

const facts = { received: 10 } as PurchaseFulfilmentFacts;

function setup(purchaseIds: string[]) {
  const scheduleLinesRepository = { findPurchaseIds: jest.fn().mockResolvedValue(purchaseIds) };
  const scheduleLinesService = new PurchaseOrderScheduleLinesDomainService(
    scheduleLinesRepository as unknown as PurchaseOrderScheduleLinesDomainRepository,
  );
  const purchasesRepository = {
    findDetailOrThrow: jest.fn((id: string) => Promise.resolve(purchase(id))),
    findFulfilmentFacts: jest.fn().mockResolvedValue(facts),
  };
  const purchasesService = { completeIfDone: jest.fn().mockResolvedValue(true) };
  const service = new PurchaseProgressService(
    purchasesService as unknown as PurchasesDomainService,
    purchasesRepository as unknown as PurchasesDomainRepository,
    scheduleLinesService,
  );
  return { service, scheduleLinesRepository, purchasesRepository, purchasesService };
}

describe('PurchaseProgressService.notifyOrderLines', () => {
  it('completes every purchase scheduled on the lines once from its fulfilment facts', async () => {
    const { service, scheduleLinesRepository, purchasesRepository, purchasesService } = setup(['pur-1', 'pur-2']);

    await service.notifyOrderLines(['line-1', 'line-2', 'line-1']);

    expect(scheduleLinesRepository.findPurchaseIds).toHaveBeenCalledWith(['line-1', 'line-2']);
    expect(purchasesRepository.findFulfilmentFacts.mock.calls).toEqual([['pur-1'], ['pur-2']]);
    expect(purchasesService.completeIfDone).toHaveBeenCalledWith(purchase('pur-1'), facts);
    expect(purchasesService.completeIfDone).toHaveBeenCalledWith(purchase('pur-2'), facts);
  });

  it('does nothing when no purchase is scheduled on the lines', async () => {
    const { service, purchasesService } = setup([]);

    await service.notifyOrderLines(['line-9']);

    expect(purchasesService.completeIfDone).not.toHaveBeenCalled();
  });
});
