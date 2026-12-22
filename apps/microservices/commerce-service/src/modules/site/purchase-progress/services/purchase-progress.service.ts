import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import { PurchaseOrderScheduleLinesDomainService } from '@domain/purchase-order-items/services/purchase-order-schedule-lines.service';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainService } from '@domain/purchases/services/purchases.service';
import { Injectable } from '@nestjs/common';
import { PurchaseActivityActionValues, purchaseActivitySubject } from '@vritti/commerce-activities';
import { SYSTEM_ACTIVITY_ACTOR } from '@vritti/platform/activity/server';

@Injectable()
export class PurchaseProgressService {
  constructor(
    private readonly purchasesService: PurchasesDomainService,
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly scheduleLinesService: PurchaseOrderScheduleLinesDomainService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Tells every purchase scheduled on the given PO lines that a document on them changed in its own feature, in the
  // caller's transaction: each completes once nothing is left open on it
  async notifyOrderLines(purchaseOrderItemIds: string[]): Promise<void> {
    await this.notifyPurchases(await this.scheduleLinesService.findPurchaseIds(purchaseOrderItemIds));
  }

  // Completes each of the given purchases once nothing is left open on it, logging each completion as the system's, in
  // the caller's transaction
  async notifyPurchases(purchaseIds: string[]): Promise<void> {
    const completed: string[] = [];
    for (const purchase of await this.purchasesRepository.findForActionByIds([...new Set(purchaseIds)])) {
      if (await this.purchasesService.completeIfDone(purchase, purchase.facts)) completed.push(purchase.id);
    }
    await this.activitiesService.recordMany(
      completed.map((purchaseId) => ({
        subject: purchaseActivitySubject(purchaseId),
        entry: { action: PurchaseActivityActionValues.COMPLETED, params: {} },
        actor: SYSTEM_ACTIVITY_ACTOR,
      })),
    );
  }
}
