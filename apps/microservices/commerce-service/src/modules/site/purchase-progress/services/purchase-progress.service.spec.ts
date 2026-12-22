import { purchaseActivitySubject } from '@vritti/commerce-activities';
import { SYSTEM_ACTIVITY_ACTOR } from '@vritti/platform/activity/server';
import 'reflect-metadata';
import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { PurchaseOrderScheduleLinesDomainRepository } from '@domain/purchase-order-items/repositories/purchase-order-schedule-lines.repository';
import { PurchaseOrderScheduleLinesDomainService } from '@domain/purchase-order-items/services/purchase-order-schedule-lines.service';
import type {
  PurchaseActionRow,
  PurchaseFulfilmentFacts,
  PurchasesDomainRepository,
} from '@domain/purchases/repositories/purchases.repository';
import type { PurchasesDomainService } from '@domain/purchases/services/purchases.service';
import { Logger } from '@nestjs/common';
import { PurchaseProgressService } from './purchase-progress.service';

beforeAll(() => Logger.overrideLogger(false));

const facts = { received: 10 } as PurchaseFulfilmentFacts;

const purchase = (id: string): PurchaseActionRow =>
  ({ id, purchaseNumber: `PUR-${id}`, purchasingOrganizationId: 'po-org-1', facts }) as PurchaseActionRow;

function setup(purchaseIds: string[]) {
  const scheduleLinesRepository = { findPurchaseIds: jest.fn().mockResolvedValue(purchaseIds) };
  const scheduleLinesService = new PurchaseOrderScheduleLinesDomainService(
    scheduleLinesRepository as unknown as PurchaseOrderScheduleLinesDomainRepository,
  );
  const purchasesRepository = {
    findForActionByIds: jest.fn((ids: string[]) => Promise.resolve(ids.map(purchase))),
  };
  const purchasesService = { completeIfDone: jest.fn((row: PurchaseActionRow) => Promise.resolve(row.id !== 'pur-2')) };
  const activitiesService = { recordMany: jest.fn() };
  const service = new PurchaseProgressService(
    purchasesService as unknown as PurchasesDomainService,
    purchasesRepository as unknown as PurchasesDomainRepository,
    scheduleLinesService,
    activitiesService as unknown as ActivitiesDomainService,
  );
  return { service, scheduleLinesRepository, purchasesRepository, purchasesService, activitiesService };
}

describe('PurchaseProgressService.notifyOrderLines', () => {
  it('completes every purchase scheduled on the lines once from its fulfilment facts, read in one query', async () => {
    const { service, scheduleLinesRepository, purchasesRepository, purchasesService, activitiesService } = setup([
      'pur-1',
      'pur-2',
    ]);

    await service.notifyOrderLines(['line-1', 'line-2', 'line-1']);

    expect(scheduleLinesRepository.findPurchaseIds).toHaveBeenCalledWith(['line-1', 'line-2']);
    expect(purchasesRepository.findForActionByIds.mock.calls).toEqual([[['pur-1', 'pur-2']]]);
    expect(purchasesService.completeIfDone).toHaveBeenCalledWith(purchase('pur-1'), facts);
    expect(purchasesService.completeIfDone).toHaveBeenCalledWith(purchase('pur-2'), facts);
    expect(activitiesService.recordMany).toHaveBeenCalledWith([
      {
        subject: purchaseActivitySubject('pur-1'),
        actor: SYSTEM_ACTIVITY_ACTOR,
        entry: { action: 'purchase.completed', params: {} },
      },
    ]);
  });

  it('does nothing when no purchase is scheduled on the lines', async () => {
    const { service, purchasesService } = setup([]);

    await service.notifyOrderLines(['line-9']);

    expect(purchasesService.completeIfDone).not.toHaveBeenCalled();
  });
});
