import { GoodsReceiptItemsDomainService } from '@domain/goods-receipts/services/goods-receipt-items.service';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import { PurchaseOrderScheduleLinesDomainService } from '@domain/purchase-order-items/services/purchase-order-schedule-lines.service';
import type { PurchaseOrderDto } from '@domain/purchase-orders/dto/entity/purchase-order.dto';
import { PurchaseOrderDetailDto } from '@domain/purchase-orders/dto/entity/purchase-order-detail.dto';
import type { ChangePurchaseOrderExchangeRateDto } from '@domain/purchase-orders/dto/request/change-purchase-order-exchange-rate.dto';
import type { ChangePurchaseOrderSupplierDto } from '@domain/purchase-orders/dto/request/change-purchase-order-supplier.dto';
import type { CreatePurchaseOrderDto } from '@domain/purchase-orders/dto/request/create-purchase-order.dto';
import type { SetPurchaseOrderConversionRateDto } from '@domain/purchase-orders/dto/request/set-purchase-order-conversion-rate.dto';
import type { SetPurchaseOrderSupplierContactDto } from '@domain/purchase-orders/dto/request/set-purchase-order-supplier-contact.dto';
import type { UpdatePurchaseOrderStatusDto } from '@domain/purchase-orders/dto/request/update-purchase-order-status.dto';
import type { UpdatePurchaseOrderTaxDateDto } from '@domain/purchase-orders/dto/request/update-purchase-order-tax-date.dto';
import { PurchaseOrdersDomainRepository } from '@domain/purchase-orders/repositories/purchase-orders.repository';
import { PurchaseOrderDeliveryCostsDomainService } from '@domain/purchase-orders/services/purchase-order-delivery-costs.service';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { PurchasingGroupsDomainService } from '@domain/purchasing-groups/services/purchasing-groups.service';
import { PurchasingOrgSupplierSettingsDomainService } from '@domain/purchasing-org-supplier-settings/services/purchasing-org-supplier-settings.service';
import { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { exchangeRatioText, type PurchaseOrder } from '@/db/schema';
import { InternalSupplyService } from '@/modules/site/internal-supply/services/internal-supply.service';
import { PurchaseProgressService } from '@/modules/site/purchase-progress/services/purchase-progress.service';
import { PurchaseOrderProblemsDto } from '../dto/entity/purchase-order-problems.dto';

export interface PurchaseOrderSite {
  siteId?: string;
  legalEntityId?: string;
  leCurrencyCode: string;
  purchasingOrganizationId: string;
}

@Injectable()
export class PurchaseOrdersService {
  private readonly logger = new Logger(PurchaseOrdersService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly itemsService: PurchaseOrderItemsDomainService,
    private readonly suppliersService: SuppliersDomainService,
    private readonly supplierTermsService: SupplierTermsDomainService,
    private readonly goodsReceiptItemsService: GoodsReceiptItemsDomainService,
    private readonly supplierBillingHoldsService: SupplierBillingHoldsDomainService,
    private readonly purchaseOrdersRepository: PurchaseOrdersDomainRepository,
    private readonly scheduleLinesService: PurchaseOrderScheduleLinesDomainService,
    private readonly purchaseProgressService: PurchaseProgressService,
    private readonly purchasingGroupsService: PurchasingGroupsDomainService,
    private readonly purchasingOrgSupplierSettings: PurchasingOrgSupplierSettingsDomainService,
    private readonly internalSupplyService: InternalSupplyService,
    private readonly deliveryCostsService: PurchaseOrderDeliveryCostsDomainService,
  ) {}

  // Creates a draft PO, for the organization's default purchasing group, at a site the supplier may be purchased from, in
  // the purchasing organization whose terms the supplier is bought on there, in one of the currencies of those terms and
  // on their payment term; refused while the supplier already has such a draft there in that currency
  async create(dto: CreatePurchaseOrderDto, site: PurchaseOrderSite): Promise<CreateResponseDto<PurchaseOrderDto>> {
    const supplier = await this.suppliersService.findByIdOrThrow(dto.supplierId);
    const scope = { purchasingOrganizationId: site.purchasingOrganizationId, legalEntityId: site.legalEntityId };
    await this.supplierTermsService.assertPurchasable(supplier.id, site.siteId, scope);
    const terms = await this.supplierTermsService.findBySupplierAndSiteOrThrow(supplier.id, site.siteId, scope);
    const currencyCode = dto.currencyCode ?? terms.currencyCode;
    this.assertTradesIn(terms.currencyCodes, currencyCode);
    const defaultGroup = await this.purchasingGroupsService.findOrCreateDefault();
    this.purchaseOrdersService.assertNoOtherDraft(
      await this.purchaseOrdersRepository.findOpenDraft({
        siteId: terms.siteId,
        supplierId: supplier.id,
        purchasingGroupId: defaultGroup.id,
        currencyCode,
        fixedOrderDate: null,
      }),
    );

    this.logger.log(`purchaseOrders.create — supplier: ${supplier.id}, currency: ${currencyCode}`);
    return this.purchaseOrdersService.create(dto, {
      ...site,
      purchasingOrganizationId: terms.purchasingOrganizationId,
      purchasingGroupId: defaultGroup.id,
      currencyCode,
      paymentTermId: terms.paymentTermId,
      enrollment: terms,
      contact: terms,
    });
  }

  // Confirms or cancels a PO and tells the purchases its lines are scheduled for, in one transaction; what a cancelled
  // PO held of their allocations is ready to order again. Sending goes through the approval service
  async updateStatus(dto: UpdatePurchaseOrderStatusDto): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(dto.id);
    const notifiesPurchases = po.purchases.length > 0;
    const lines = notifiesPurchases ? await this.itemsService.findRowsByPurchaseOrderIds([po.id]) : [];
    return this.database.runInTransaction(async () => {
      const result = await this.purchaseOrdersService.changeStatus(po, dto.status);
      await this.internalSupplyService.followPurchaseOrder(po.id);
      if (notifiesPurchases) await this.purchaseProgressService.notifyOrderLines(lines.map((line) => line.id));
      return result;
    });
  }

  // Sets a PO's tax date and moves every line that follows it in the same transaction
  async updateTaxDate(dto: UpdatePurchaseOrderTaxDateDto): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(dto.id);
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
  // supplier's terms in force at the site; refused while that supplier already has a draft there for the PO's purchasing
  // group in the PO's currency
  async changeSupplier(dto: ChangePurchaseOrderSupplierDto, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(dto.id);
    if (await this.scheduleLinesService.hasAllocationLines(po.id)) {
      throw new ConflictException({
        label: 'Cannot Change Supplier',
        detail: `"${po.poNumber}" orders what purchases released for this supplier; remove those lines first.`,
      });
    }
    const supplier = await this.suppliersService.findWithPartyOrThrow(dto.supplierId);
    const scope = PurchaseOrdersDomainService.termsScopeOf(po);
    await this.supplierTermsService.assertPurchasable(supplier.id, po.siteId, scope);
    const terms = await this.supplierTermsService.findBySupplierAndSiteOrThrow(supplier.id, po.siteId, scope);
    const currencyCode = terms.currencyCodes.includes(po.currencyCode) ? po.currencyCode : terms.currencyCode;
    this.purchaseOrdersService.assertNoOtherDraft(
      await this.purchaseOrdersRepository.findOpenDraft({
        siteId: po.siteId,
        supplierId: supplier.id,
        purchasingGroupId: po.purchasingGroupId,
        currencyCode,
        fixedOrderDate: po.orderDateFixed ? po.orderDate : null,
      }),
      po.id,
    );

    // A catalog priced the lines for the supplier they leave, so its steps go with it
    return this.database.runInTransaction(async () => {
      await this.itemsService.clearCatalogPrices(po.id);
      return this.purchaseOrdersService.changeSupplier(
        po,
        {
          id: supplier.id,
          name: supplier.partyName,
          currencyCode: terms.currencyCode,
          currencyCodes: terms.currencyCodes,
          paymentTermId: terms.paymentTermId,
          contact: terms,
        },
        leCurrencyCode,
        dto.exchangeRate,
      );
    });
  }

  // Sets a draft PO's supplier contact from its supplier's pool — the contact person, an email, a phone and an address —
  // storing the text of each; a part left out keeps its value, null clears it
  async setSupplierContact(dto: SetPurchaseOrderSupplierContactDto): Promise<SuccessResponseDto> {
    const { id, ...picks } = dto;
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(id);
    const ordering = await this.supplierTermsService.resolveOrderingPicks(po.supplierId, picks);
    return this.purchaseOrdersService.setSupplierContact(po, {
      ...(ordering.person !== undefined ? { orderContactName: ordering.person?.name ?? null } : {}),
      ...(ordering.email !== undefined ? { orderEmail: ordering.email?.value ?? null } : {}),
      ...(ordering.phone !== undefined ? { orderPhone: ordering.phone?.value ?? null } : {}),
      ...(ordering.address !== undefined ? { orderAddress: ordering.address?.address ?? null } : {}),
    });
  }

  // Sets the rate from another of the supplier's currencies into the PO currency and converts its lines in it again
  async setConversionRate(dto: SetPurchaseOrderConversionRateDto): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(dto.id);
    const terms = await this.supplierTermsService.findBySupplierAndSiteOrThrow(
      po.supplierId,
      po.siteId,
      PurchaseOrdersDomainService.termsScopeOf(po),
    );
    await this.assertRateCurrency(po, terms.currencyCodes, dto.currencyCode);

    const repricedCount = await this.database.runInTransaction(async () => {
      const rate = await this.purchaseOrdersService.setConversionRate(po, dto.currencyCode, dto.rate);
      const conversionRates = { ...po.conversionRates, [dto.currencyCode]: rate };
      const count = await this.itemsService.repriceSourceCurrency({ ...po, conversionRates }, dto.currencyCode, rate);
      await this.purchaseOrdersService.syncTotalAmount(po.id);
      return count;
    });
    return {
      success: true,
      message: `${exchangeRatioText(dto.rate, dto.currencyCode, po.currencyCode)} on "${po.poNumber}"; ${pluralize('line', repricedCount, true)} converted again.`,
    };
  }

  // Changes a foreign-currency PO's rate into the legal entity's currency
  async changeExchangeRate(
    dto: ChangePurchaseOrderExchangeRateDto,
    leCurrencyCode: string,
  ): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(dto.id);
    return this.purchaseOrdersService.changeExchangeRate(po, dto.exchangeRate, dto.exchangeRateFixed, leCurrencyCode);
  }

  // Marks the delivery of a confirmed PO completed: nothing more is expected of its lines, its statuses follow and the
  // purchases it is scheduled for are told, in one transaction. A PO to one of our own sites is closed, cancelling what
  // its lines still had to receive, so the site stops supplying it
  async completeDelivery(id: string): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(id);
    this.purchaseOrdersService.assertDeliveryCompletable(po);
    const lines = await this.itemsService.findRowsByPurchaseOrderIds([po.id]);
    const isOwnSite = po.supplyingSiteId !== null;
    const completedLines = await this.database.runInTransaction(async () => {
      if (isOwnSite) await this.purchaseOrdersService.completeDelivery(po);
      const count = isOwnSite
        ? await this.itemsService.cancelRemaining(po.id)
        : await this.itemsService.completeAllDeliveries(po.id);
      if (isOwnSite) await this.internalSupplyService.followPurchaseOrder(po.id);
      await this.purchaseOrdersService.syncProgress([po.id]);
      await this.purchaseProgressService.notifyOrderLines(lines.map((line) => line.id));
      return count;
    });
    this.logger.log(`purchaseOrders.completeDelivery — ${po.poNumber}, lines: ${completedLines}`);
    return {
      success: true,
      message: isOwnSite
        ? `Purchase order "${po.poNumber}" marked delivery completed: ${pluralize('line', completedLines, true)} cancelled what was left to receive.`
        : `Purchase order "${po.poNumber}" marked delivery completed: no more goods are expected.`,
    };
  }

  // Returns one PO with what the user may do with its approval: approve as one of the approvers of its supplier's terms
  // in force at the site who did not ask to send it, reject as any of them; and whether its lines may name new MRPs
  async findById(id: string, userId: string | null): Promise<PurchaseOrderDetailDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(id);
    const terms = await this.supplierTermsService.findPurchasingSnapshot(
      po.supplierId,
      po.siteId,
      PurchaseOrdersDomainService.termsScopeOf(po),
    );
    const approvers = { userId, approverUserIds: terms?.approverUserIds ?? [] };
    const canAddItemMrps =
      !po.purchasingOrganizationId ||
      (await this.purchasingOrgSupplierSettings.purchaseOrdersAddMrps(po.purchasingOrganizationId));
    return PurchaseOrderDetailDto.fromDetail(po, {
      canAddItemMrps,
      canApprove: this.purchaseOrdersService.mayApprove(po, approvers),
      canReject: this.purchaseOrdersService.isApprover(approvers),
    });
  }

  // Gathers the flags raised on a PO's receipts and the open holds on its invoices, grouped by order line; lots are
  // checked against the ordered MRP only where the request names its legal entity's currency
  async findProblems(id: string, leCurrencyCode: string): Promise<PurchaseOrderProblemsDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(id);
    const receiptItems = await this.goodsReceiptItemsService.findFlaggedForPurchaseOrder(po.id, leCurrencyCode);
    const holds = await this.supplierBillingHoldsService.findOpenForPurchaseOrder(po.id);
    return PurchaseOrderProblemsDto.from(receiptItems, holds);
  }

  // Deletes a draft PO; what it held of purchases' allocations is ready to order again and the purchases are told, in one
  // transaction
  async delete(id: string): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(id);
    return this.database.runInTransaction(async () => {
      const result = await this.purchaseOrdersService.delete(po);
      await this.purchaseProgressService.notifyPurchases(po.purchases.map((purchase) => purchase.id));
      return result;
    });
  }

  // Rejects a currency the supplier's terms do not order in
  private assertTradesIn(currencyCodes: string[], currencyCode: string): void {
    if (currencyCodes.includes(currencyCode)) return;
    throw new BadRequestException({
      label: 'Currency Not Accepted',
      detail: `This supplier is ordered from in ${currencyCodes.join(', ')}, not ${currencyCode}.`,
      errors: [{ field: 'currencyCode', message: "Not one of the supplier's currencies" }],
    });
  }

  // An order takes a rate from a currency its supplier is ordered in, one it already keeps a rate from, or one a
  // delivery cost on it waits for
  private async assertRateCurrency(
    po: Pick<PurchaseOrder, 'id' | 'poNumber' | 'conversionRates'>,
    supplierCurrencies: string[],
    currencyCode: string,
  ): Promise<void> {
    if (supplierCurrencies.includes(currencyCode) || po.conversionRates[currencyCode]) return;
    const awaited = await this.deliveryCostsService.findPendingRateCurrencies(po.id);
    if (awaited.includes(currencyCode)) return;
    throw new BadRequestException({
      label: 'Currency Not on the Order',
      detail: `Nothing on "${po.poNumber}" is in ${currencyCode}.`,
      errors: [{ field: 'currencyCode', message: 'Nothing on this order is in this currency' }],
    });
  }
}
