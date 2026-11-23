import { PurchaseOrderScheduleLinesDomainService } from '@domain/purchase-order-items/services/purchase-order-schedule-lines.service';
import type { PurchaseRow } from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainService } from '@domain/purchases/services/purchases.service';
import { Injectable } from '@nestjs/common';

@Injectable()
export class PurchaseProgressService {
  constructor(
    private readonly purchasesService: PurchasesDomainService,
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly scheduleLinesService: PurchaseOrderScheduleLinesDomainService,
  ) {}

  // Completes the purchase once nothing is left open on it, in the caller's transaction; returns whether it did
  async completeIfDone(purchase: PurchaseRow): Promise<boolean> {
    const facts = await this.purchasesRepository.findFulfilmentFacts(purchase.id);
    return this.purchasesService.completeIfDone(purchase, facts);
  }

  // Tells every purchase scheduled on the given PO lines that a document on them changed in its own feature, in the
  // caller's transaction: each completes once nothing is left open on it
  async notifyOrderLines(purchaseOrderItemIds: string[]): Promise<void> {
    await this.notifyPurchases(await this.scheduleLinesService.findPurchaseIds(purchaseOrderItemIds));
  }

  // Completes each of the given purchases once nothing is left open on it, in the caller's transaction
  async notifyPurchases(purchaseIds: string[]): Promise<void> {
    for (const purchaseId of new Set(purchaseIds)) {
      const purchase = await this.purchasesRepository.findDetailOrThrow(purchaseId);
      await this.completeIfDone(purchase);
    }
  }
}
