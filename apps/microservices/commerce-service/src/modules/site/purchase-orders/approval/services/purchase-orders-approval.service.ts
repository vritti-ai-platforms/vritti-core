import type { PurchaseOrderItemRow } from '@domain/purchase-order-items/repositories/purchase-order-items.repository';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { RejectPurchaseOrderDto } from '@domain/purchase-orders/dto/request/reject-purchase-order.dto';
import type { PurchaseOrderRow } from '@domain/purchase-orders/repositories/purchase-orders.repository';
import {
  type PurchaseOrderApprovers,
  PurchaseOrdersDomainService,
} from '@domain/purchase-orders/services/purchase-orders.service';
import type { SupplierTermsScope } from '@domain/supplier-terms/repositories/supplier-terms.repository';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders, parseSiteContexts } from '@vritti/platform/tenancy';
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
    private readonly supplierTermsService: SupplierTermsDomainService,
    private readonly purchasingRulesService: PurchasingRulesService,
    private readonly orderingService: PurchaseOrderingService,
  ) {}

  // Sends a PO: a draft needs every line set up for the supplier where the site's rules require it and waits for
  // approval when its supplier's terms in force at the site ask for it, the threshold compared in the currency of the
  // supplier's purchasing-org record; an approved PO goes out as approved. Once sent, what it ordered is recorded when
  // the site updates supplier items from its orders, all in one transaction
  async send(id: string, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(id);
    const lines = await this.itemsService.findRowsByPurchaseOrderIds([po.id]);
    if (po.status === PurchaseOrderStatusValues.APPROVED) {
      await this.database.runInTransaction(async () => {
        await this.purchaseOrdersService.sendApproved(po);
        await this.recordSentOrder(po, lines, headers);
      });
      this.logger.log(`purchaseOrders.send — ${po.poNumber} approved → SENT`);
      return { success: true, message: `Purchase order "${po.poNumber}" sent.` };
    }

    const scope = this.termsScopeOf(po);
    await this.supplierTermsService.assertPurchasable(po.supplierId, po.siteId, scope);
    const terms = await this.supplierTermsService.findBySupplierAndSiteOrThrow(po.supplierId, po.siteId, scope);
    await this.purchasingRulesService.assertSourced(
      po.supplierId,
      po.siteId,
      lines.map((line) => ({
        inventoryItemId: line.inventoryItemId,
        uomId: line.uomId,
        onDate: line.expectedDeliveryDate,
      })),
      'status',
    );
    const status = await this.database.runInTransaction(async () => {
      const reached = await this.purchaseOrdersService.requestSend(
        po,
        terms,
        headers.userId || null,
        this.legalEntityCurrencyOf(po, headers),
      );
      if (reached === PurchaseOrderStatusValues.SENT) await this.recordSentOrder(po, lines, headers);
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

  // Approves a PO waiting for approval as one of the current approvers of its supplier's terms at the site
  async approve(id: string, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(id);
    const approvers = await this.findApprovers(po, headers);
    this.logger.log(`purchaseOrders.approve — ${po.poNumber}`);
    return this.purchaseOrdersService.approve(po, approvers);
  }

  // Rejects a PO waiting for approval back to draft with a reason; a draft the supplier got meanwhile for the site and
  // currency merges into it, in one transaction
  async reject(dto: RejectPurchaseOrderDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(dto.id);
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
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(id);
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

  // Gathers the caller and the current approvers of the supplier's terms in force at the PO's site
  private async findApprovers(po: PurchaseOrderRow, headers: NatsHeaders): Promise<PurchaseOrderApprovers> {
    const terms = await this.supplierTermsService.findPurchasingSnapshot(
      po.supplierId,
      po.siteId,
      this.termsScopeOf(po),
    );
    return { userId: headers.userId || null, approverUserIds: terms?.approverUserIds ?? [] };
  }

  // The purchasing organization whose terms a PO's supplier is bought on, the PO's own when it was raised in one
  private termsScopeOf(po: PurchaseOrderRow): SupplierTermsScope {
    return po.purchasingOrganizationId
      ? { purchasingOrganizationId: po.purchasingOrganizationId, legalEntityId: po.legalEntityId }
      : { legalEntityId: po.legalEntityId };
  }

  // Records what a sent PO ordered when the site updates supplier items from its orders; sent from its purchasing
  // organization's workspace, what it paid becomes that purchasing organization's price at the site too
  private recordSentOrder(po: PurchaseOrderRow, lines: PurchaseOrderItemRow[], headers: NatsHeaders): Promise<void> {
    const isPurchasingOrg = Boolean(headers.purchasingOrgId) && headers.purchasingOrgId === po.purchasingOrganizationId;
    return this.purchasingRulesService.recordSentOrder(
      {
        siteId: po.siteId,
        supplierId: po.supplierId,
        poNumber: po.poNumber,
        orderDate: po.orderDate,
        purchasingOrgId: isPurchasingOrg ? headers.purchasingOrgId : undefined,
      },
      lines,
    );
  }

  // The currency of the PO's site's legal entity: the request's in a site or LE workspace, else the site's context
  private legalEntityCurrencyOf(po: PurchaseOrderRow, headers: NatsHeaders): string | undefined {
    if (headers.leCurrencyCode) return headers.leCurrencyCode;
    return parseSiteContexts(headers.siteContexts).find((site) => site.siteId === po.siteId)?.currencyCode;
  }
}
