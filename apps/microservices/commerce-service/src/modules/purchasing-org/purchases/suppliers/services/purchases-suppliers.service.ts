import { GoodsReceiptsDomainService } from '@domain/goods-receipts/services/goods-receipts.service';
import { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import { PurchaseAllocationDto } from '@domain/purchase-item-allocations/dto/entity/purchase-allocation.dto';
import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import { Injectable } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import _ from '@vritti/api-sdk/lodash';
import {
  PurchaseSupplierDocumentListDto,
  type PurchaseSupplierDocumentRows,
  type PurchaseSupplierDocumentsDto,
  type PurchaseSupplierSummaryDto,
} from '../dto/entity/purchase-supplier-summary.dto';

@Injectable()
export class PurchasesSuppliersService {
  constructor(
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly allocationsService: PurchaseItemAllocationsDomainService,
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly deliveriesService: InboundDeliveriesDomainService,
    private readonly goodsReceiptsService: GoodsReceiptsDomainService,
    private readonly invoicesService: SupplierBillingDomainService,
  ) {}

  // Returns one row per supplier a purchase's items are allocated to: how many items, what they are sourced at in their
  // allocations' currency, how far its allocations got in primary units and the POs scheduled for the purchase, by
  // supplier name
  async findSummary(id: string): Promise<PurchaseSupplierSummaryDto[]> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const [allocations, purchaseOrders] = await Promise.all([
      this.allocationsService.findByPurchaseId(purchase.id),
      this.purchaseOrdersService.findForPurchase(purchase.id),
    ]);
    const bySupplier = _.groupBy(allocations, 'supplierId');
    const rows = Object.entries(bySupplier).map(([supplierId, ofSupplier]) => {
      const dtos = ofSupplier.map((allocation) => PurchaseAllocationDto.from(allocation));
      const sum = (amount: (dto: PurchaseAllocationDto) => number) =>
        dtos.reduce((total, dto) => total.plus(amount(dto)), new Decimal(0)).toNumber();
      return {
        supplierId,
        supplierName: ofSupplier[0].supplierName,
        itemCount: _.uniq(ofSupplier.map((allocation) => allocation.purchaseItemId)).length,
        ...this.allocationsService.sourcedTotal(ofSupplier, ofSupplier[0].currencyCode),
        allocatedPrimaryQty: sum((dto) => dto.primaryUomQty),
        onDraftPrimaryQty: sum((dto) => dto.onDraftPrimaryQty),
        orderedPrimaryQty: sum((dto) => dto.orderedPrimaryQty),
        receivedPrimaryQty: sum((dto) => dto.receivedPrimaryQty),
        invoicedPrimaryQty: sum((dto) => dto.invoicedPrimaryQty),
        purchaseOrders: PurchaseSupplierDocumentListDto.from({
          purchaseOrders: purchaseOrders.filter((po) => po.supplierId === supplierId),
          deliveries: [],
          receipts: [],
          invoices: [],
        }).purchaseOrders,
      };
    });
    return _.sortBy(rows, 'supplierName');
  }

  // Returns the documents of each supplier on a purchase: the POs scheduled for it and the deliveries, receipts and
  // invoices on them, by supplier name
  async findDocuments(id: string): Promise<PurchaseSupplierDocumentsDto[]> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const [allocations, purchaseOrders, deliveries, receipts, invoices] = await Promise.all([
      this.allocationsService.findByPurchaseId(purchase.id),
      this.purchaseOrdersService.findForPurchase(purchase.id),
      this.deliveriesService.findForPurchase(purchase.id),
      this.goodsReceiptsService.findForPurchase(purchase.id),
      this.invoicesService.findForPurchase(purchase.id),
    ]);
    const names = new Map<string, string>([
      ...allocations.map((allocation) => [allocation.supplierId, allocation.supplierName] as const),
      ...purchaseOrders.map((po) => [po.supplierId, po.supplierName ?? ''] as const),
    ]);
    const rows = [...names.entries()].map(([supplierId, supplierName]) => {
      const ofSupplier = <T extends { supplierId: string }>(documents: T[]) =>
        documents.filter((document) => document.supplierId === supplierId);
      const documents: PurchaseSupplierDocumentRows = {
        purchaseOrders: ofSupplier(purchaseOrders),
        deliveries: ofSupplier(deliveries),
        receipts: ofSupplier(receipts),
        invoices: ofSupplier(invoices),
      };
      return { supplierId, supplierName, documents: PurchaseSupplierDocumentListDto.from(documents) };
    });
    return _.sortBy(rows, 'supplierName');
  }
}
