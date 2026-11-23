import type { PurchaseOrderItemRow } from '@domain/purchase-order-items/repositories/purchase-order-items.repository';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { RejectPurchaseOrderDto } from '@domain/purchase-orders/dto/request/reject-purchase-order.dto';
import type { PurchaseOrderRow } from '@domain/purchase-orders/repositories/purchase-orders.repository';
import {
  type PurchaseOrderApprovers,
  PurchaseOrdersDomainService,
} from '@domain/purchase-orders/services/purchase-orders.service';
import { SupplierEnrollmentsDomainService } from '@domain/supplier-enrollments/services/supplier-enrollments.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { NatsHeaders } from '@vritti/api-sdk/nats';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PurchaseOrderStatusValues } from '@/db/schema';
import { PurchaseOrderingService } from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';

@Injectable()
export class PurchaseOrdersApprovalService {
  private readonly logger = new Logger(PurchaseOrdersApprovalService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly itemsService: PurchaseOrderItemsDomainService,
    private readonly supplierEnrollmentsService: SupplierEnrollmentsDomainService,
    private readonly purchasingRulesService: PurchasingRulesService,
    private readonly orderingService: PurchaseOrderingService,
  ) {}

  // Sends a PO: a draft needs every line set up for the supplier where the site's rules require it and waits for
  // approval when its supplier's enrollment at the site asks for it; an approved PO goes out as approved. Once sent, what
  // it ordered is recorded when the site updates supplier items from its orders, all in one transaction
  async send(id: string, headers: NatsHeaders, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(id);
    const lines = await this.itemsService.findRowsByPurchaseOrderIds([po.id]);
    if (po.status === PurchaseOrderStatusValues.APPROVED) {
      await this.database.runInTransaction(async () => {
        await this.purchaseOrdersService.sendApproved(po);
        await this.recordSentOrder(po, lines);
      });
      this.logger.log(`purchaseOrders.send — ${po.poNumber} approved → SENT`);
      return { success: true, message: `Purchase order "${po.poNumber}" sent.` };
    }

    await this.supplierEnrollmentsService.assertPurchasable(po.supplierId, po.siteId);
    const enrollment = await this.supplierEnrollmentsService.findBySupplierAndSiteOrThrow(po.supplierId, po.siteId);
    await this.purchasingRulesService.assertSourced(po.supplierId, po.siteId, lines, 'status');
    const status = await this.database.runInTransaction(async () => {
      const reached = await this.purchaseOrdersService.requestSend(
        po,
        enrollment,
        headers.userId || null,
        leCurrencyCode,
      );
      if (reached === PurchaseOrderStatusValues.SENT) await this.recordSentOrder(po, lines);
      return reached;
    });
    this.logger.log(`purchaseOrders.send — ${po.poNumber} → ${status}`);
    return {
      success: true,
      message:
        status === PurchaseOrderStatusValues.SENT
          ? `Purchase order "${po.poNumber}" sent.`
          : `Purchase order "${po.poNumber}" is waiting for approval before it is sent.`,
    };
  }

  // Approves a PO waiting for approval as one of its supplier's current enrollment approvers at the site
  async approve(id: string, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(id);
    const approvers = await this.findApprovers(po, headers);
    this.logger.log(`purchaseOrders.approve — ${po.poNumber}`);
    return this.purchaseOrdersService.approve(po, approvers);
  }

  // Rejects a PO waiting for approval back to draft with a reason; a draft the supplier got meanwhile for the site and
  // currency merges into it, in one transaction
  async reject(dto: RejectPurchaseOrderDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(dto.id);
    const approvers = await this.findApprovers(po, headers);
    this.logger.log(`purchaseOrders.reject — ${po.poNumber}`);
    return this.database.runInTransaction(async () => {
      const merged = await this.orderingService.backToDraftMerging(po, () =>
        this.purchaseOrdersService.reject(po, approvers, dto.reason),
      );
      return this.withMergedSibling(merged.result, merged.mergedNumber);
    });
  }

  // Moves an approved PO back to draft so it can be changed; a draft the supplier got meanwhile for the site and currency
  // merges into it, in one transaction
  async backToDraft(id: string): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(id);
    this.logger.log(`purchaseOrders.backToDraft — ${po.poNumber}`);
    return this.database.runInTransaction(async () => {
      const merged = await this.orderingService.backToDraftMerging(po, () =>
        this.purchaseOrdersService.backToDraft(po),
      );
      return this.withMergedSibling(merged.result, merged.mergedNumber);
    });
  }

  // Adds to a result that a sibling draft was merged into the PO, when one was
  private withMergedSibling(result: SuccessResponseDto, siblingNumber: string | null): SuccessResponseDto {
    if (!siblingNumber) return result;
    return { ...result, message: `${result.message} Draft "${siblingNumber}" was merged into it.` };
  }

  // Gathers the caller and the current approvers on the supplier's enrollment at the PO's site
  private async findApprovers(po: PurchaseOrderRow, headers: NatsHeaders): Promise<PurchaseOrderApprovers> {
    const enrollment = await this.supplierEnrollmentsService.findPurchasingSnapshot(po.supplierId, po.siteId);
    return { userId: headers.userId || null, approverUserIds: enrollment?.approverUserIds ?? [] };
  }

  // Records what a sent PO ordered when the site updates supplier items from its orders
  private recordSentOrder(po: PurchaseOrderRow, lines: PurchaseOrderItemRow[]): Promise<void> {
    return this.purchasingRulesService.recordSentOrder(
      { siteId: po.siteId, supplierId: po.supplierId, poNumber: po.poNumber, orderDate: po.orderDate },
      lines,
    );
  }
}
