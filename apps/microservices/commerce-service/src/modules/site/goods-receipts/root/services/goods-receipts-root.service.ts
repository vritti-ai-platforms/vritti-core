import { GoodsReceiptLotsDomainService } from '@domain/goods-receipt-lots/services/goods-receipt-lots.service';
import type { CreateGoodsReceiptFromDeliveryDto } from '@domain/goods-receipts/dto/request/create-goods-receipt-from-delivery.dto';
import type { UpdateGoodsReceiptDto } from '@domain/goods-receipts/dto/request/update-goods-receipt.dto';
import type { GoodsReceiptRow } from '@domain/goods-receipts/repositories/goods-receipts.repository';
import { GoodsReceiptItemsDomainService } from '@domain/goods-receipts/services/goods-receipt-items.service';
import { GoodsReceiptsDomainService } from '@domain/goods-receipts/services/goods-receipts.service';
import { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import _ from '@vritti/api-sdk/lodash';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { InboundDeliverySourceValues } from '@/db/schema';
import { PurchaseOrderingService } from '@/modules/site/purchase-ordering/services/purchase-ordering.service';

@Injectable()
export class GoodsReceiptsService {
  private readonly logger = new Logger(GoodsReceiptsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly goodsReceiptsService: GoodsReceiptsDomainService,
    private readonly goodsReceiptItemsService: GoodsReceiptItemsDomainService,
    private readonly goodsReceiptLotsService: GoodsReceiptLotsDomainService,
    private readonly deliveriesService: InboundDeliveriesDomainService,
    private readonly deliveryLinesService: InboundDeliveryLinesDomainService,
    private readonly supplierTermsService: SupplierTermsDomainService,
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly orderingService: PurchaseOrderingService,
  ) {}

  // Creates a draft receipt of an inbound delivery that is not received or cancelled and has no draft receipt yet,
  // pre-filled with what is still open on each of its lines
  async createFromDelivery(
    dto: CreateGoodsReceiptFromDeliveryDto,
    leCurrencyCode: string,
  ): Promise<CreateResponseDto<{ id: string; grNumber: string }>> {
    const delivery = await this.deliveriesService.findDetailOrThrow(dto.inboundDeliveryId);
    this.deliveriesService.assertReceivable(delivery);
    const lines = await this.deliveryLinesService.findReceivableOrThrow(delivery);
    for (const purchasingOrganizationId of _.uniq(_.compact(_.map(lines, 'purchasingOrganizationId')))) {
      await this.supplierTermsService.assertPurchasable(delivery.supplierId, delivery.siteId, {
        purchasingOrganizationId,
      });
    }

    this.logger.log(`goodsReceipts.createFromDelivery — ${delivery.deliveryNumber}, lines: ${lines.length}`);
    return this.database.runInTransaction(async () => {
      const created = await this.goodsReceiptsService.createDraft({
        supplierId: delivery.supplierId,
        inboundDeliveryId: delivery.id,
        siteId: delivery.siteId,
        legalEntityId: delivery.legalEntityId,
        receivedDate: dto.receivedDate,
        notes: dto.notes,
        lines,
      });
      if (delivery.source === InboundDeliverySourceValues.SHIPPED) {
        await this.addTransitLots(created.data.id, leCurrencyCode);
      }
      return created;
    });
  }

  // Changes a draft receipt's notes and, receiving from another of our sites, its write-off; a Receive with Invoice
  // receipt changes only with its supplier invoice
  async update(dto: UpdateGoodsReceiptDto): Promise<SuccessResponseDto> {
    const receipt = await this.goodsReceiptsService.findDraftOrThrow(dto.id, 'Cannot Edit Receipt');
    this.assertNotReceiveWithInvoice(receipt);
    this.logger.log(`goodsReceipts.update — ${receipt.grNumber}`);
    if (dto.notes !== undefined) await this.goodsReceiptsService.updateNotes(receipt, dto.notes);
    if (dto.transitLossBorneBy !== undefined || dto.writeOffReason !== undefined) {
      await this.goodsReceiptsService.setTransitWriteOff(receipt, {
        transitLossBorneBy: dto.transitLossBorneBy === undefined ? receipt.transitLossBorneBy : dto.transitLossBorneBy,
        writeOffReason: dto.writeOffReason === undefined ? receipt.writeOffReason : dto.writeOffReason,
      });
    }
    return { success: true, message: `Goods receipt "${receipt.grNumber}" updated successfully.` };
  }

  // Deletes a draft receipt with the delivery created behind it, and a PO a direct receipt drafted for it once nothing
  // else names it, in one transaction; a Receive with Invoice receipt goes only with its supplier invoice
  async delete(id: string): Promise<SuccessResponseDto> {
    const receipt = await this.goodsReceiptsService.findDraftOrThrow(id, 'Cannot Delete');
    this.assertNotReceiveWithInvoice(receipt);
    const items = await this.goodsReceiptItemsService.findByReceiptId(receipt.id);
    const purchaseOrderIds = await this.purchaseOrdersService.findIdsOfLines(
      items.map((item) => item.purchaseOrderItemId),
    );
    return this.database.runInTransaction(async () => {
      const result = await this.goodsReceiptsService.delete(receipt);
      if (receipt.deliverySource === InboundDeliverySourceValues.GOODS_RECEIPT) {
        await this.deliveriesService.deleteForPurchase({
          id: receipt.inboundDeliveryId,
          deliveryNumber: receipt.deliveryNumber,
          source: receipt.deliverySource,
        });
      }
      await this.orderingService.removeEmptyDirectOrders(purchaseOrderIds);
      return result;
    });
  }

  // Rejects a change to a Receive with Invoice receipt, which is edited, posted and discarded with its supplier invoice (409)
  private assertNotReceiveWithInvoice(receipt: GoodsReceiptRow): void {
    if (receipt.deliverySource !== InboundDeliverySourceValues.SUPPLIER_BILLING) return;
    this.purchasesRepository.rejectChangeOutside(
      `Goods receipt "${receipt.grNumber}"`,
      'its supplier invoice in Receive with Invoice',
    );
  }

  // Puts the lots a shipped delivery's stock is in on the receipt's lot-tracked items, so receiving it is placing those
  // lots
  private async addTransitLots(goodsReceiptId: string, leCurrencyCode: string): Promise<void> {
    const items = await this.goodsReceiptItemsService.findByReceiptId(goodsReceiptId);
    const lotsByLine = _.groupBy(
      await this.deliveryLinesService.findLineLots(items.map((item) => item.inboundDeliveryLineId)),
      'inboundDeliveryLineId',
    );
    for (const item of items) {
      await this.goodsReceiptLotsService.addTransitLots(
        { id: item.id, siteId: item.siteId, tracking: item.inventoryItemTracking },
        lotsByLine[item.inboundDeliveryLineId] ?? [],
        leCurrencyCode,
      );
    }
  }
}
