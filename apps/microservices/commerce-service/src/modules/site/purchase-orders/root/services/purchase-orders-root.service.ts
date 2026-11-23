import { GoodsReceiptItemsDomainService } from '@domain/goods-receipts/services/goods-receipt-items.service';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import { PurchaseOrderScheduleLinesDomainService } from '@domain/purchase-order-items/services/purchase-order-schedule-lines.service';
import type { PurchaseOrderDto } from '@domain/purchase-orders/dto/entity/purchase-order.dto';
import { PurchaseOrderDetailDto } from '@domain/purchase-orders/dto/entity/purchase-order-detail.dto';
import type { ChangePurchaseOrderExchangeRateDto } from '@domain/purchase-orders/dto/request/change-purchase-order-exchange-rate.dto';
import type { ChangePurchaseOrderSupplierDto } from '@domain/purchase-orders/dto/request/change-purchase-order-supplier.dto';
import type { CreatePurchaseOrderDto } from '@domain/purchase-orders/dto/request/create-purchase-order.dto';
import type { SetPurchaseOrderConversionRateDto } from '@domain/purchase-orders/dto/request/set-purchase-order-conversion-rate.dto';
import type { UpdatePurchaseOrderStatusDto } from '@domain/purchase-orders/dto/request/update-purchase-order-status.dto';
import type { UpdatePurchaseOrderTaxDateDto } from '@domain/purchase-orders/dto/request/update-purchase-order-tax-date.dto';
import { PurchaseOrdersDomainRepository } from '@domain/purchase-orders/repositories/purchase-orders.repository';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { SupplierEnrollmentsDomainService } from '@domain/supplier-enrollments/services/supplier-enrollments.service';
import { SupplierInvoiceHoldsDomainService } from '@domain/supplier-invoices/services/supplier-invoice-holds.service';
import { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { Supplier } from '@/db/schema';
import { PurchaseProgressService } from '@/modules/site/purchase-progress/services/purchase-progress.service';
import { PurchaseOrderProblemsDto } from '../dto/entity/purchase-order-problems.dto';

export interface PurchaseOrderSite {
  siteId?: string;
  leCurrencyCode: string;
}

@Injectable()
export class PurchaseOrdersService {
  private readonly logger = new Logger(PurchaseOrdersService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly itemsService: PurchaseOrderItemsDomainService,
    private readonly suppliersService: SuppliersDomainService,
    private readonly supplierEnrollmentsService: SupplierEnrollmentsDomainService,
    private readonly goodsReceiptItemsService: GoodsReceiptItemsDomainService,
    private readonly supplierInvoiceHoldsService: SupplierInvoiceHoldsDomainService,
    private readonly purchaseOrdersRepository: PurchaseOrdersDomainRepository,
    private readonly scheduleLinesService: PurchaseOrderScheduleLinesDomainService,
    private readonly purchaseProgressService: PurchaseProgressService,
  ) {}

  // Creates a draft PO at a site the supplier may be purchased from, in one of the supplier's currencies, on the payment
  // term of the supplier's enrollment at the site; refused while the supplier already has a draft there in that currency
  async create(dto: CreatePurchaseOrderDto, site: PurchaseOrderSite): Promise<CreateResponseDto<PurchaseOrderDto>> {
    const supplier = await this.suppliersService.findByIdOrThrow(dto.supplierId);
    await this.supplierEnrollmentsService.assertPurchasable(supplier.id, site.siteId);
    const enrollment = await this.supplierEnrollmentsService.findBySupplierAndSiteOrThrow(supplier.id, site.siteId);
    const currencyCode = dto.currencyCode ?? supplier.currencyCode;
    this.assertTradesIn(supplier, currencyCode);
    this.purchaseOrdersService.assertNoOtherDraft(
      await this.purchaseOrdersRepository.findOpenDraft({
        siteId: enrollment.siteId,
        supplierId: supplier.id,
        currencyCode,
      }),
    );

    this.logger.log(`purchaseOrders.create — supplier: ${supplier.id}, currency: ${currencyCode}`);
    return this.purchaseOrdersService.create(dto, {
      ...site,
      currencyCode,
      paymentTermId: enrollment.paymentTermId,
      enrollment,
    });
  }

  // Confirms or cancels a PO and tells the purchases its lines are scheduled for, in one transaction; what a cancelled
  // PO held of their allocations is ready to order again. Sending goes through the approval service
  async updateStatus(dto: UpdatePurchaseOrderStatusDto): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(dto.id);
    const notifiesPurchases = po.purchases.length > 0;
    const lines = notifiesPurchases ? await this.itemsService.findRowsByPurchaseOrderIds([po.id]) : [];
    return this.database.runInTransaction(async () => {
      const result = await this.purchaseOrdersService.changeStatus(po, dto.status);
      if (notifiesPurchases) await this.purchaseProgressService.notifyOrderLines(lines.map((line) => line.id));
      return result;
    });
  }

  // Sets a PO's tax date and moves every line that follows it in the same transaction
  async updateTaxDate(dto: UpdatePurchaseOrderTaxDateDto): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(dto.id);
    const movedCount = await this.database.runInTransaction(async () => {
      await this.purchaseOrdersService.updateTaxDate(po, dto.taxDate);
      return this.itemsService.followPoTaxDate(po.id, dto.taxDate);
    });
    return {
      success: true,
      message: `Tax date of purchase order "${po.poNumber}" set to ${dto.taxDate}; ${pluralize('following line', movedCount, true)} updated.`,
    };
  }

  // Moves a draft PO no purchase's allocation is scheduled on to another supplier its site may purchase from, on that
  // supplier's payment term at the site; refused while that supplier already has a draft there in the PO's currency
  async changeSupplier(dto: ChangePurchaseOrderSupplierDto, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(dto.id);
    if (await this.scheduleLinesService.hasAllocationLines(po.id)) {
      throw new ConflictException({
        label: 'Cannot Change Supplier',
        detail: `"${po.poNumber}" orders what purchases released for this supplier; remove those lines first.`,
      });
    }
    const supplier = await this.suppliersService.findWithPartyOrThrow(dto.supplierId);
    await this.supplierEnrollmentsService.assertPurchasable(supplier.id, po.siteId);
    const enrollment = await this.supplierEnrollmentsService.findBySupplierAndSiteOrThrow(supplier.id, po.siteId);
    const currencyCode = supplier.currencyCodes.includes(po.currencyCode) ? po.currencyCode : supplier.currencyCode;
    this.purchaseOrdersService.assertNoOtherDraft(
      await this.purchaseOrdersRepository.findOpenDraft({ siteId: po.siteId, supplierId: supplier.id, currencyCode }),
      po.id,
    );

    return this.purchaseOrdersService.changeSupplier(
      po,
      {
        id: supplier.id,
        name: supplier.partyName,
        currencyCode: supplier.currencyCode,
        currencyCodes: supplier.currencyCodes,
        paymentTermId: enrollment.paymentTermId,
      },
      leCurrencyCode,
      dto.exchangeRate,
    );
  }

  // Sets the rate from another of the supplier's currencies into the PO currency and converts its lines in it again
  async setConversionRate(dto: SetPurchaseOrderConversionRateDto): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(dto.id);
    const supplier = await this.suppliersService.findByIdOrThrow(po.supplierId);
    this.assertTradesIn(supplier, dto.currencyCode);

    const repricedCount = await this.database.runInTransaction(async () => {
      const rate = await this.purchaseOrdersService.setConversionRate(po, dto.currencyCode, dto.rate);
      const conversionRates = { ...po.conversionRates, [dto.currencyCode]: rate };
      const count = await this.itemsService.repriceSourceCurrency({ ...po, conversionRates }, dto.currencyCode, rate);
      await this.purchaseOrdersService.syncTotalAmount(po.id);
      return count;
    });
    return {
      success: true,
      message: `1 ${dto.currencyCode} = ${dto.rate} ${po.currencyCode} on "${po.poNumber}"; ${pluralize('line', repricedCount, true)} converted again.`,
    };
  }

  // Changes a foreign-currency PO's rate into the legal entity's currency
  async changeExchangeRate(
    dto: ChangePurchaseOrderExchangeRateDto,
    leCurrencyCode: string,
  ): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(dto.id);
    return this.purchaseOrdersService.changeExchangeRate(po, dto.exchangeRate, leCurrencyCode);
  }

  // Marks a confirmed PO delivery completed: its lines and schedule lines cancel what they still had to receive, its
  // statuses follow and the purchases it is scheduled for are told, in one transaction
  async completeDelivery(id: string): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(id);
    this.purchaseOrdersService.assertDeliveryCompletable(po);
    const lines = await this.itemsService.findRowsByPurchaseOrderIds([po.id]);
    const cancelledLines = await this.database.runInTransaction(async () => {
      await this.purchaseOrdersService.completeDelivery(po);
      const count = await this.itemsService.cancelRemaining(po.id);
      await this.purchaseOrdersService.syncProgress([po.id]);
      await this.purchaseProgressService.notifyOrderLines(lines.map((line) => line.id));
      return count;
    });
    this.logger.log(`purchaseOrders.completeDelivery — ${po.poNumber}, lines cancelled: ${cancelledLines}`);
    return {
      success: true,
      message: `Purchase order "${po.poNumber}" marked delivery completed; ${pluralize('line', cancelledLines, true)} cancelled what was left to receive.`,
    };
  }

  // Returns one PO with what the user may do with its approval: approve as one of its supplier's enrollment approvers
  // at the site who did not ask to send it, reject as any of them
  async findById(id: string, userId: string | null, leCurrencyCode: string): Promise<PurchaseOrderDetailDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(id);
    const enrollment = await this.supplierEnrollmentsService.findPurchasingSnapshot(po.supplierId, po.siteId);
    const approvers = { userId, approverUserIds: enrollment?.approverUserIds ?? [] };
    return PurchaseOrderDetailDto.fromDetail(po, leCurrencyCode, {
      canApprove: this.purchaseOrdersService.mayApprove(po, approvers),
      canReject: this.purchaseOrdersService.isApprover(approvers),
    });
  }

  // Gathers the flags raised on a PO's receipts and the open holds on its invoices, grouped by order line
  async findProblems(id: string): Promise<PurchaseOrderProblemsDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(id);
    const receiptItems = await this.goodsReceiptItemsService.findFlaggedForPurchaseOrder(po.id);
    const holds = await this.supplierInvoiceHoldsService.findOpenForPurchaseOrder(po.id);
    return PurchaseOrderProblemsDto.from(receiptItems, holds);
  }

  // Deletes a draft PO; what it held of purchases' allocations is ready to order again and the purchases are told, in one
  // transaction
  async delete(id: string): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(id);
    return this.database.runInTransaction(async () => {
      const result = await this.purchaseOrdersService.delete(po);
      await this.purchaseProgressService.notifyPurchases(po.purchases.map((purchase) => purchase.id));
      return result;
    });
  }

  // Rejects a currency the supplier does not trade in
  private assertTradesIn(supplier: Supplier, currencyCode: string): void {
    if (supplier.currencyCodes.includes(currencyCode)) return;
    throw new BadRequestException({
      label: 'Currency Not Accepted',
      detail: `This supplier trades in ${supplier.currencyCodes.join(', ')}, not ${currencyCode}.`,
      errors: [{ field: 'currencyCode', message: "Not one of the supplier's currencies" }],
    });
  }
}
