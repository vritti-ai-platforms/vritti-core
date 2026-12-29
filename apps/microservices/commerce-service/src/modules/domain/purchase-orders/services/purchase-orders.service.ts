import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, desc, inArray } from '@vritti/api-sdk/drizzle-orm';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ValidationException,
} from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import {
  convertMinorAt,
  type ExchangeRatio,
  exchangeRatioText,
  type PurchaseOrder,
  type PurchaseOrderBillingStatus,
  PurchaseOrderBillingStatusValues,
  type PurchaseOrderReceiptStatus,
  PurchaseOrderReceiptStatusValues,
  type PurchaseOrderStatus,
  PurchaseOrderStatusValues,
  parties,
  purchaseOrders,
  reducedExchangeRatio,
  UNIT_EXCHANGE_RATIO,
} from '@/db/schema';
import { PurchaseOrderDto } from '../dto/entity/purchase-order.dto';
import { PurchaseOrderCountsDto } from '../dto/entity/purchase-order-counts.dto';
import type { CreatePurchaseOrderDto } from '../dto/request/create-purchase-order.dto';
import type { UpdatePurchaseOrderNotesDto } from '../dto/request/update-purchase-order-notes.dto';
import {
  type PurchaseOrderLineCounters,
  type PurchaseOrderRow,
  type PurchaseOrderSupplierFilter,
  PurchaseOrdersDomainRepository,
} from '../repositories/purchase-orders.repository';
import { PurchaseOrderDeliveryCostsDomainService } from './purchase-order-delivery-costs.service';

export type PurchaseOrderEnrollmentSnapshot = Pick<
  PurchaseOrder,
  'ordering' | 'approvalEnabled' | 'approvalThreshold' | 'approvalCurrencyCode' | 'qualityCheckEnabled'
>;

export type PurchaseOrderContactSnapshot = Pick<
  PurchaseOrder,
  'orderContactName' | 'orderEmail' | 'orderPhone' | 'orderAddress'
>;

export interface PurchaseOrderCreateContext {
  siteId?: string;
  legalEntityId?: string;
  purchasingOrganizationId: string;
  purchasingGroupId: string;
  currencyCode: string;
  leCurrencyCode: string;
  paymentTermId: string | null;
  enrollment: PurchaseOrderEnrollmentSnapshot;
  contact: PurchaseOrderContactSnapshot;
}

export interface PurchaseOrderApprovalAmount {
  currencyCodes: string[];
  total: bigint | null;
}

export interface PurchaseOrderApprovers {
  userId: string | null;
  approverUserIds: string[];
}

export interface PurchaseOrderSupplier {
  id: string;
  name: string;
  currencyCode: string;
  currencyCodes: string[];
  paymentTermId: string | null;
  contact: PurchaseOrderContactSnapshot;
}

export interface PurchaseOrderForPurchase {
  siteId: string;
  legalEntityId?: string;
  purchasingOrganizationId: string | null;
  purchasingGroupId: string;
  supplierId: string;
  paymentTermId: string | null;
  currencyCode: string;
  exchangeRate: ExchangeRatio;
  exchangeRateFixed: boolean;
  orderDate: string;
  orderDateFixed: boolean;
  status: typeof PurchaseOrderStatusValues.DRAFT | typeof PurchaseOrderStatusValues.CONFIRMED;
  enrollment: PurchaseOrderEnrollmentSnapshot;
  contact: PurchaseOrderContactSnapshot;
}

export interface PurchaseOrderStatuses {
  receiptStatus: PurchaseOrderReceiptStatus;
  invoiceStatus: PurchaseOrderBillingStatus;
}

@Injectable()
export class PurchaseOrdersDomainService {
  private readonly logger = new Logger(PurchaseOrdersDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    poNumber: { column: purchaseOrders.poNumber, type: 'string' },
    supplierName: { column: parties.displayName, type: 'string' },
  };
  private static readonly FILTER_FIELD_MAP: FieldMap = {
    status: { column: purchaseOrders.status, type: 'string' },
    receiptStatus: { column: purchaseOrders.receiptStatus, type: 'string' },
    invoiceStatus: { column: purchaseOrders.invoiceStatus, type: 'string' },
    supplierId: { column: purchaseOrders.supplierId, type: 'string' },
    siteId: { column: purchaseOrders.siteId, type: 'string' },
    sites: { column: purchaseOrders.siteId, type: 'string' },
    purchasingGroupId: { column: purchaseOrders.purchasingGroupId, type: 'string' },
  };
  private static readonly SORT_FIELD_MAP: FieldMap = {
    ...PurchaseOrdersDomainService.SEARCH_FIELD_MAP,
    ...PurchaseOrdersDomainService.FILTER_FIELD_MAP,
    orderDate: { column: purchaseOrders.orderDate, type: 'string' },
    taxDate: { column: purchaseOrders.taxDate, type: 'string' },
  };

  private static readonly TAX_DATE_EDITABLE_STATUSES: PurchaseOrderStatus[] = [
    PurchaseOrderStatusValues.DRAFT,
    PurchaseOrderStatusValues.SENT,
    PurchaseOrderStatusValues.CONFIRMED,
  ];

  private static readonly STATUS_TRANSITIONS: Record<PurchaseOrderStatus, PurchaseOrderStatus[]> = {
    [PurchaseOrderStatusValues.DRAFT]: [
      PurchaseOrderStatusValues.PENDING_APPROVAL,
      PurchaseOrderStatusValues.SENT,
      PurchaseOrderStatusValues.CONFIRMED,
      PurchaseOrderStatusValues.CANCELLED,
    ],
    [PurchaseOrderStatusValues.PENDING_APPROVAL]: [
      PurchaseOrderStatusValues.APPROVED,
      PurchaseOrderStatusValues.DRAFT,
      PurchaseOrderStatusValues.CANCELLED,
    ],
    [PurchaseOrderStatusValues.APPROVED]: [
      PurchaseOrderStatusValues.SENT,
      PurchaseOrderStatusValues.CONFIRMED,
      PurchaseOrderStatusValues.DRAFT,
      PurchaseOrderStatusValues.CANCELLED,
    ],
    [PurchaseOrderStatusValues.SENT]: [PurchaseOrderStatusValues.CONFIRMED, PurchaseOrderStatusValues.CANCELLED],
    [PurchaseOrderStatusValues.CONFIRMED]: [PurchaseOrderStatusValues.CANCELLED],
    [PurchaseOrderStatusValues.DELIVERY_COMPLETED]: [],
    [PurchaseOrderStatusValues.CANCELLED]: [],
    [PurchaseOrderStatusValues.REJECTED]: [],
  };

  private static readonly MANUAL_STATUSES: PurchaseOrderStatus[] = [
    PurchaseOrderStatusValues.CONFIRMED,
    PurchaseOrderStatusValues.CANCELLED,
  ];

  private static readonly IN_APPROVAL_STATUSES: PurchaseOrderStatus[] = [
    PurchaseOrderStatusValues.PENDING_APPROVAL,
    PurchaseOrderStatusValues.APPROVED,
  ];

  constructor(
    private readonly repository: PurchaseOrdersDomainRepository,
    private readonly deliveryCostsService: PurchaseOrderDeliveryCostsDomainService,
  ) {}

  // Creates a draft PO at the given site, else the request's, with the supplier contact of its terms, storing an exchange
  // rate only when its currency is not the legal entity's
  async create(
    dto: CreatePurchaseOrderDto,
    context: PurchaseOrderCreateContext,
  ): Promise<CreateResponseDto<PurchaseOrderDto>> {
    const exchangeRate = this.resolveExchangeRateOrThrow(
      context.currencyCode,
      context.leCurrencyCode,
      dto.exchangeRate,
    );
    const poNumber = await this.repository.generatePoNumber();
    const created = await this.repository.create({
      siteId: context.siteId,
      ...(context.legalEntityId ? { legalEntityId: context.legalEntityId } : {}),
      purchasingOrganizationId: context.purchasingOrganizationId,
      purchasingGroupId: context.purchasingGroupId,
      supplierId: dto.supplierId,
      supplyingSiteId: await this.repository.findSupplyingSiteId(dto.supplierId),
      poNumber,
      paymentTermId: context.paymentTermId,
      currencyCode: context.currencyCode,
      exchangeRate,
      exchangeRateFixed: dto.exchangeRateFixed === true && context.currencyCode !== context.leCurrencyCode,
      orderDate: dto.orderDate,
      taxDate: dto.taxDate,
      notes: dto.notes,
      ...PurchaseOrdersDomainService.enrollmentSnapshot(context.enrollment),
      ...PurchaseOrdersDomainService.contactSnapshot(context.contact),
    });
    await this.deliveryCostsService.copySupplierTerms(created.id);

    this.logger.log(`Created PO ${poNumber} at site ${created.siteId}`);
    return {
      success: true,
      message: `Purchase order "${poNumber}" created successfully.`,
      data: await this.findById(created.id),
    };
  }

  // Creates a PO for purchase allocations, a draft to collect them or confirmed for what is received at once, with the
  // supplier contact of its terms and without lines yet, in the caller's transaction; the rate is resolved first. A PO made in a purchasing org names its site's
  // legal entity, which the request does not carry
  async createForPurchase({ enrollment, contact, ...order }: PurchaseOrderForPurchase): Promise<PurchaseOrder> {
    const poNumber = await this.repository.generatePoNumber();
    const created = await this.repository.create({
      ...order,
      supplyingSiteId: await this.repository.findSupplyingSiteId(order.supplierId),
      ...PurchaseOrdersDomainService.enrollmentSnapshot(enrollment),
      ...PurchaseOrdersDomainService.contactSnapshot(contact),
      poNumber,
      taxDate: order.orderDate,
      notes: null,
    });
    await this.deliveryCostsService.copySupplierTerms(created.id);
    this.logger.log(`Created PO ${poNumber} (${order.status}) at site ${created.siteId}`);
    return created;
  }

  // Copies the supplier's enrollment at the site onto a draft PO again as more allocations join it, in the caller's
  // transaction
  async refreshSnapshot(
    po: Pick<PurchaseOrder, 'id' | 'poNumber'>,
    enrollment: PurchaseOrderEnrollmentSnapshot,
  ): Promise<void> {
    await this.repository.update(po.id, PurchaseOrdersDomainService.enrollmentSnapshot(enrollment));
    this.logger.log(`Refreshed the enrollment snapshot of PO ${po.poNumber}`);
  }

  // Updates the notes on a purchase order
  async updateNotes(dto: UpdatePurchaseOrderNotesDto): Promise<SuccessResponseDto> {
    const po = await this.findWritableDetailOrThrow(dto.id);
    this.assertNotInApproval(po, 'Cannot Update Notes');
    await this.repository.update(po.id, { notes: dto.notes ?? null });
    this.logger.log(`Updated PO ${po.poNumber} notes`);
    return { success: true, message: `Notes updated for purchase order "${po.poNumber}".` };
  }

  // Sets the tax date of a PO whose lines are still editable; the caller moves the lines that follow it
  async updateTaxDate(po: PurchaseOrderRow, taxDate: string): Promise<void> {
    this.assertTaxDateEditable(po);
    await this.repository.update(po.id, { taxDate });
    this.logger.log(`Updated PO ${po.poNumber} tax date to ${taxDate}`);
  }

  // Moves a draft PO to another supplier and its terms' supplier contact, switching to its default currency when it does
  // not trade in the PO's
  async changeSupplier(
    po: PurchaseOrderRow,
    supplier: PurchaseOrderSupplier,
    leCurrencyCode: string,
    exchangeRate: ExchangeRatio | undefined,
  ): Promise<SuccessResponseDto> {
    this.assertSupplierChangeable(po);

    const keepsCurrency = supplier.currencyCodes.includes(po.currencyCode);
    const currencyCode = keepsCurrency ? po.currencyCode : supplier.currencyCode;
    await this.repository.update(po.id, {
      supplierId: supplier.id,
      supplyingSiteId: await this.repository.findSupplyingSiteId(supplier.id),
      paymentTermId: supplier.paymentTermId,
      ...PurchaseOrdersDomainService.contactSnapshot(supplier.contact),
      conversionRates: {},
      currencyCode,
      exchangeRate: keepsCurrency
        ? po.exchangeRate
        : this.resolveExchangeRateOrThrow(currencyCode, leCurrencyCode, exchangeRate),
      exchangeRateFixed: keepsCurrency && po.exchangeRateFixed,
    });
    await this.deliveryCostsService.reset(po.id);

    this.logger.log(`Changed PO ${po.poNumber} supplier to ${supplier.id}`);
    return { success: true, message: `Supplier changed to "${supplier.name}" for purchase order "${po.poNumber}".` };
  }

  // Sets the supplier contact a draft PO is sent to; a part left out keeps its value
  async setSupplierContact(
    po: PurchaseOrderRow,
    contact: Partial<PurchaseOrderContactSnapshot>,
  ): Promise<SuccessResponseDto> {
    if (po.status !== PurchaseOrderStatusValues.DRAFT) {
      throw new BadRequestException({
        label: 'Cannot Change Supplier Contact',
        detail: `"${po.poNumber}" is ${po.status}; the supplier contact can only be changed while it is a draft.`,
      });
    }
    await this.repository.update(po.id, contact);
    this.logger.log(`Set the supplier contact of PO ${po.poNumber}`);
    return { success: true, message: `Supplier contact updated for purchase order "${po.poNumber}".` };
  }

  // Changes the rate into the legal entity's currency of a foreign-currency PO, and whether that rate is fixed — its
  // goods receipts then take it instead of the rate on the day they arrive — until a receipt of it is posted
  async changeExchangeRate(
    po: PurchaseOrderRow,
    exchangeRate: ExchangeRatio,
    exchangeRateFixed: boolean | undefined,
    leCurrencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.assertNotInApproval(po, 'Cannot Change Exchange Rate');
    this.assertPricingUnlocked(po, 'Cannot Change Exchange Rate');
    if (po.currencyCode === leCurrencyCode) {
      throw new BadRequestException({
        label: 'Cannot Change Exchange Rate',
        detail: `"${po.poNumber}" is in ${leCurrencyCode}, the legal entity's currency, so its rate is always 1.`,
      });
    }

    await this.repository.update(po.id, {
      exchangeRate,
      ...(exchangeRateFixed === undefined ? {} : { exchangeRateFixed }),
    });
    this.logger.log(
      `Changed PO ${po.poNumber} exchange rate to ${exchangeRatioText(exchangeRate, po.currencyCode, leCurrencyCode)}`,
    );
    return { success: true, message: `Exchange rate updated for purchase order "${po.poNumber}".` };
  }

  // Records what another supplier currency is worth in the PO currency; the caller converts its lines and syncs the
  // total
  async setConversionRate(po: PurchaseOrderRow, currencyCode: string, rate: ExchangeRatio): Promise<ExchangeRatio> {
    this.assertNotInApproval(po, 'Cannot Change Conversion Rate');
    this.assertPricingUnlocked(po, 'Cannot Change Conversion Rate');
    if (currencyCode === po.currencyCode) {
      throw new BadRequestException({
        label: 'Same Currency',
        detail: `The purchase order is already in ${currencyCode}.`,
        errors: [{ field: 'currencyCode', message: 'Same as the PO currency' }],
      });
    }
    const stored = reducedExchangeRatio(rate);
    await this.repository.update(po.id, { conversionRates: { ...po.conversionRates, [currencyCode]: stored } });
    this.logger.log(`Set PO ${po.poNumber} rate ${exchangeRatioText(stored, currencyCode, po.currencyCode)}`);
    return stored;
  }

  // Confirms or cancels a PO, in the caller's transaction; sending and its approval go through requestSend, approve,
  // reject, sendApproved and backToDraft, completing delivery through completeDelivery
  async changeStatus(po: PurchaseOrderRow, status: PurchaseOrderStatus): Promise<SuccessResponseDto> {
    if (!PurchaseOrdersDomainService.MANUAL_STATUSES.includes(status)) {
      throw new BadRequestException({
        label: 'Cannot Change Status',
        detail: `Move "${po.poNumber}" to ${status} with its own action: Send, Approve, Reject or Back to Draft.`,
        errors: [{ field: 'status', message: 'Use the matching action' }],
      });
    }
    this.assertTransition(po, status, 'Cannot Change Status');
    if (status === PurchaseOrderStatusValues.CONFIRMED && po.status !== PurchaseOrderStatusValues.SENT) {
      throw new BadRequestException({
        label: 'Cannot Change Status',
        detail: `Only a sent purchase order is confirmed by hand; send "${po.poNumber}" instead.`,
        errors: [{ field: 'status', message: 'Send it instead' }],
      });
    }
    if (status === PurchaseOrderStatusValues.CANCELLED) this.assertCancellable(po);
    if (status === PurchaseOrderStatusValues.CONFIRMED) {
      await this.deliveryCostsService.requireWorkedOut(po, 'Cannot Confirm');
    }
    await this.repository.update(po.id, { status });
    this.logger.log(`PO ${po.poNumber} status → ${status}`);
    return { success: true, message: `Purchase order "${po.poNumber}" status updated to ${status}.` };
  }

  // Asks to send a draft PO with a priced total and known delivery costs, copying its supplier's terms again: it waits for approval when the
  // terms' approval applies to its total in the threshold's currency and is sent otherwise, clearing its last approval
  // and rejection, in the caller's transaction; returns the status it reached. A PO to one of our sites needs no price
  // within its legal entity and is confirmed instead of sent — its order is placed at once — expecting an invoice only
  // as given
  async requestSend(
    po: PurchaseOrderRow,
    enrollment: PurchaseOrderEnrollmentSnapshot,
    userId: string | null,
    leCurrencyCode: string | undefined,
    internal: { invoiceExpected: boolean } | null,
  ): Promise<PurchaseOrderStatus> {
    this.assertInStatus(po, PurchaseOrderStatusValues.DRAFT, 'Cannot Send');
    if (po.totalAmount <= 0n && (internal === null || internal.invoiceExpected)) {
      throw new BadRequestException({
        label: 'Cannot Send',
        detail: `Add priced line items before sending "${po.poNumber}".`,
      });
    }
    await this.deliveryCostsService.requireWorkedOut(po, 'Cannot Send');
    const amount = this.approvalAmountOf(po, enrollment.approvalCurrencyCode, leCurrencyCode);
    const status = this.requiresApproval(enrollment, amount)
      ? PurchaseOrderStatusValues.PENDING_APPROVAL
      : internal
        ? PurchaseOrderStatusValues.CONFIRMED
        : PurchaseOrderStatusValues.SENT;
    await this.repository.update(po.id, {
      ...PurchaseOrdersDomainService.enrollmentSnapshot(enrollment),
      ...(internal ? { invoiceExpected: internal.invoiceExpected } : {}),
      status,
      sendRequestedBy: userId,
      sendRequestedAt: new Date(),
      approvedBy: null,
      approvedAt: null,
      rejectionReason: null,
      rejectedBy: null,
      rejectedAt: null,
    });
    this.logger.log(`PO ${po.poNumber} send requested → ${status}`);
    return status;
  }

  // Sends an approved PO to its supplier as it was approved, in the caller's transaction; one to a site of ours is
  // confirmed instead, expecting an invoice only as given. Returns the status it reached
  async sendApproved(
    po: PurchaseOrderRow,
    internal: { invoiceExpected: boolean } | null,
  ): Promise<PurchaseOrderStatus> {
    this.assertInStatus(po, PurchaseOrderStatusValues.APPROVED, 'Cannot Send');
    await this.deliveryCostsService.requireWorkedOut(po, 'Cannot Send');
    const status = internal ? PurchaseOrderStatusValues.CONFIRMED : PurchaseOrderStatusValues.SENT;
    await this.repository.update(po.id, { status, ...(internal ? { invoiceExpected: internal.invoiceExpected } : {}) });
    this.logger.log(`PO ${po.poNumber} approved → ${status}`);
    return status;
  }

  // Approves a PO waiting for approval as one of its supplier's enrollment approvers who did not ask to send it
  async approve(po: PurchaseOrderRow, approvers: PurchaseOrderApprovers): Promise<SuccessResponseDto> {
    this.assertInStatus(po, PurchaseOrderStatusValues.PENDING_APPROVAL, 'Cannot Approve');
    if (!this.mayApprove(po, approvers)) {
      throw new ForbiddenException({
        label: 'Cannot Approve',
        detail: this.isApprover(approvers)
          ? `You asked to send "${po.poNumber}", so another approver has to approve it.`
          : "Only the approvers on the supplier's enrollment at this site can approve it.",
      });
    }
    await this.repository.update(po.id, {
      status: PurchaseOrderStatusValues.APPROVED,
      approvedBy: approvers.userId,
      approvedAt: new Date(),
    });
    this.logger.log(`PO ${po.poNumber} approved`);
    return { success: true, message: `Purchase order "${po.poNumber}" approved; it can be sent now.` };
  }

  // Sends a PO waiting for approval back to draft with the reason, as one of its supplier's enrollment approvers
  async reject(po: PurchaseOrderRow, approvers: PurchaseOrderApprovers, reason: string): Promise<SuccessResponseDto> {
    this.assertInStatus(po, PurchaseOrderStatusValues.PENDING_APPROVAL, 'Cannot Reject');
    if (!this.isApprover(approvers)) {
      throw new ForbiddenException({
        label: 'Cannot Reject',
        detail: "Only the approvers on the supplier's enrollment at this site can reject it.",
      });
    }
    await this.repository.update(po.id, {
      status: PurchaseOrderStatusValues.DRAFT,
      rejectionReason: reason,
      rejectedBy: approvers.userId,
      rejectedAt: new Date(),
    });
    this.logger.log(`PO ${po.poNumber} rejected → DRAFT`);
    return { success: true, message: `Purchase order "${po.poNumber}" rejected and moved back to draft.` };
  }

  // Moves an approved PO back to draft so it can be changed, dropping its approval
  async backToDraft(po: PurchaseOrderRow): Promise<SuccessResponseDto> {
    this.assertInStatus(po, PurchaseOrderStatusValues.APPROVED, 'Cannot Move Back to Draft');
    await this.repository.update(po.id, {
      status: PurchaseOrderStatusValues.DRAFT,
      approvedBy: null,
      approvedAt: null,
    });
    this.logger.log(`PO ${po.poNumber} approved → DRAFT`);
    return {
      success: true,
      message: `Purchase order "${po.poNumber}" moved back to draft; it needs sending again.`,
    };
  }

  // Marks a confirmed PO delivery completed, in the caller's transaction; the caller cancels what its lines still had to receive
  async completeDelivery(po: PurchaseOrderRow): Promise<void> {
    this.assertDeliveryCompletable(po);
    await this.repository.update(po.id, { status: PurchaseOrderStatusValues.DELIVERY_COMPLETED });
    this.logger.log(`Marked PO ${po.poNumber} delivery completed`);
  }

  // Recomputes the cached receipt and invoicing statuses of the given POs from their line counters, in the caller's transaction
  async syncProgress(purchaseOrderIds: string[]): Promise<void> {
    const ids = _.uniq(purchaseOrderIds);
    const orders = await this.repository.findProgress(ids);
    const linesByOrder = _.groupBy(await this.repository.findLineCounters(ids), 'purchaseOrderId');
    for (const po of orders) {
      const next = this.deriveStatuses(linesByOrder[po.id] ?? [], po.invoiceExpected);
      if (next.receiptStatus === po.receiptStatus && next.invoiceStatus === po.invoiceStatus) continue;
      await this.repository.update(po.id, next);
      this.logger.log(`PO ${po.poNumber} receipt → ${next.receiptStatus}, invoicing → ${next.invoiceStatus}`);
    }
  }

  // Recomputes the cached receipt and invoicing statuses of the POs the given lines belong to, in the caller's transaction
  async syncProgressOfItems(purchaseOrderItemIds: string[]): Promise<void> {
    await this.syncProgress(await this.repository.findIdsByItemIds(purchaseOrderItemIds));
  }

  // Recalculates a PO's total from the sum of its line totals, and its delivery costs on them, in the caller's
  // transaction
  async syncTotalAmount(id: string): Promise<void> {
    await this.repository.syncTotalAmount(id);
    await this.deliveryCostsService.sync(id);
  }

  // Returns one purchase order header
  async findById(id: string): Promise<PurchaseOrderDto> {
    return PurchaseOrderDto.from(await this.findDetailOrThrow(id));
  }

  // Returns one page of purchase orders
  async findForTable(state: TableState): Promise<{ result: PurchaseOrderDto[]; count: number }> {
    const orderBy = FilterProcessor.buildOrderBy(state.sort, PurchaseOrdersDomainService.SORT_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findForTable({
      where: and(
        FilterProcessor.buildWhere(state.filters, PurchaseOrdersDomainService.FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, PurchaseOrdersDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [desc(purchaseOrders.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(PurchaseOrderDto.from), count };
  }

  // Counts a purchase order's lines and the deliveries, receipts and invoices on them, one per tab of its detail page
  async findCounts(id: string): Promise<PurchaseOrderCountsDto> {
    return PurchaseOrderCountsDto.from(await this.repository.findCountsOrThrow(id));
  }

  // Returns paginated purchase order options for select dropdowns, optionally narrowed to statuses and a supplier
  findForSelect(query: SelectOptionsQueryDto & { status?: string; supplierId?: string }): Promise<SelectQueryResult> {
    const statuses = (query.status ?? '')
      .split(',')
      .map((status) => status.trim())
      .filter((status): status is PurchaseOrderStatus => status in PurchaseOrderStatusValues);

    return this.repository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: purchaseOrders.id } },
      label: { default: 'poNumber', allowed: { poNumber: purchaseOrders.poNumber } },
      additionals: {
        allowed: {
          currencyCode: purchaseOrders.currencyCode,
          exchangeRate: purchaseOrders.exchangeRate,
        },
      },
      where: query.supplierId ? { supplierId: query.supplierId } : undefined,
      conditions: statuses.length > 0 ? [inArray(purchaseOrders.status, statuses)] : undefined,
      orderBy: {
        default: 'poNumber',
        allowed: {
          poNumber: { by: purchaseOrders.poNumber, direction: 'desc' },
          newest: { by: purchaseOrders.createdAt, direction: 'desc' },
        },
      },
    });
  }

  // Returns the POs with a line scheduled for a purchase, with their suppliers, line counts and receipt state
  findForPurchase(purchaseId: string): Promise<PurchaseOrderRow[]> {
    return this.repository.findForPurchase(purchaseId);
  }

  // Returns a supplier's POs at a site in the given statuses, oldest first
  findForSupplierAtSite(filter: PurchaseOrderSupplierFilter): Promise<PurchaseOrderRow[]> {
    return this.repository.findForSupplierAtSite(filter);
  }

  // Returns the POs the given lines belong to
  findIdsOfLines(purchaseOrderItemIds: string[]): Promise<string[]> {
    return this.repository.findIdsByItemIds(_.uniq(purchaseOrderItemIds));
  }

  // Rejects a second draft PO for a supplier at a site in a currency, naming the one already open (409)
  assertNoOtherDraft(existing: Pick<PurchaseOrder, 'id' | 'poNumber'> | undefined, exceptId?: string): void {
    if (!existing || existing.id === exceptId) return;
    throw new ConflictException({
      label: 'Draft Already Open',
      detail: `"${existing.poNumber}" is already a draft for this supplier in this currency at this site; add the lines to it instead.`,
      errors: [{ field: 'supplierId', message: `Draft ${existing.poNumber} is open` }],
    });
  }

  // Approval applies when it is enabled and there is no threshold, an amount is in another currency than the threshold's
  // (the supplier's purchasing-org record's), the total is unknown, or the total reaches the threshold
  requiresApproval(
    enrollment: Pick<PurchaseOrderEnrollmentSnapshot, 'approvalEnabled' | 'approvalThreshold' | 'approvalCurrencyCode'>,
    amount: PurchaseOrderApprovalAmount,
  ): boolean {
    if (!enrollment.approvalEnabled) return false;
    if (enrollment.approvalThreshold === null) return true;
    if (amount.currencyCodes.some((currencyCode) => currencyCode !== enrollment.approvalCurrencyCode)) return true;
    if (amount.total === null) return true;
    return amount.total >= enrollment.approvalThreshold;
  }

  // Expresses a PO's total in the approval threshold's currency: as it is when the PO is in that currency, through the
  // PO's rate when the threshold is in the site's legal entity's currency, else left in its own (which needs approval)
  approvalAmountOf(
    po: Pick<PurchaseOrder, 'currencyCode' | 'exchangeRate' | 'totalAmount'>,
    approvalCurrencyCode: string | null,
    leCurrencyCode: string | undefined,
  ): PurchaseOrderApprovalAmount {
    if (approvalCurrencyCode && approvalCurrencyCode !== po.currencyCode && approvalCurrencyCode === leCurrencyCode) {
      return {
        currencyCodes: [approvalCurrencyCode],
        total: convertMinorAt(po.totalAmount, po.currencyCode, approvalCurrencyCode, po.exchangeRate),
      };
    }
    return { currencyCodes: [po.currencyCode], total: po.totalAmount };
  }

  // Whether the user is one of the approvers and did not ask to send the PO
  mayApprove(po: Pick<PurchaseOrder, 'sendRequestedBy'>, approvers: PurchaseOrderApprovers): boolean {
    return this.isApprover(approvers) && approvers.userId !== po.sendRequestedBy;
  }

  // Whether the user is one of the supplier's enrollment approvers at the PO's site
  isApprover(approvers: PurchaseOrderApprovers): boolean {
    return approvers.userId !== null && approvers.approverUserIds.includes(approvers.userId);
  }

  // Derives a PO's receipt and invoicing statuses from its lines: due = ordered + free − cancelled; a line is received
  // once received ≥ due or its delivery is completed, and invoiced once invoiced ≥ due, no more invoices are expected of
  // it, or everything received of a completed line is invoiced; open to invoice = received − returned − invoiced. A PO no
  // invoice follows has nothing to invoice
  deriveStatuses(lines: PurchaseOrderLineCounters[], invoiceExpected: boolean): PurchaseOrderStatuses {
    const due = (line: PurchaseOrderLineCounters) =>
      new Decimal(line.primaryUomQty).plus(line.freePrimaryQty).minus(line.cancelledPrimaryQty);
    const received = lines.reduce((total, line) => total.plus(line.receivedPrimaryQty), new Decimal(0));
    const invoiced = lines.reduce((total, line) => total.plus(line.invoicedPrimaryQty), new Decimal(0));
    const openToInvoice = lines.reduce(
      (total, line) =>
        total.plus(
          Decimal.max(
            0,
            new Decimal(line.receivedPrimaryQty).minus(line.returnedPrimaryQty).minus(line.invoicedPrimaryQty),
          ),
        ),
      new Decimal(0),
    );

    const isInvoiced = (line: PurchaseOrderLineCounters) => {
      const kept = new Decimal(line.receivedPrimaryQty).minus(line.returnedPrimaryQty);
      const toInvoice = line.deliveryCompleted ? Decimal.min(due(line), kept) : due(line);
      return line.finalInvoice || new Decimal(line.invoicedPrimaryQty).gte(toInvoice);
    };

    let receiptStatus: PurchaseOrderReceiptStatus = PurchaseOrderReceiptStatusValues.NOT_RECEIVED;
    if (received.gt(0)) {
      receiptStatus = lines.every(
        (line) => line.deliveryCompleted || new Decimal(line.receivedPrimaryQty).gte(due(line)),
      )
        ? PurchaseOrderReceiptStatusValues.RECEIVED
        : PurchaseOrderReceiptStatusValues.PARTIAL;
    }

    let invoiceStatus: PurchaseOrderBillingStatus =
      openToInvoice.gt(0) && invoiceExpected
        ? PurchaseOrderBillingStatusValues.TO_INVOICE
        : PurchaseOrderBillingStatusValues.NOTHING_TO_INVOICE;
    if (invoiced.gt(0)) {
      invoiceStatus = lines.every((line) => isInvoiced(line))
        ? PurchaseOrderBillingStatusValues.INVOICED
        : PurchaseOrderBillingStatusValues.PARTIAL;
    }
    return { receiptStatus, invoiceStatus };
  }

  // Loads a PO with its supplier name, line count and receipt state, throwing when it is out of reach
  async findDetailOrThrow(id: string): Promise<PurchaseOrderRow> {
    const po = await this.repository.findDetail(id);
    if (!po) throw new NotFoundException('Purchase order not found.');
    return po;
  }

  // Loads a PO the caller may act on, refusing one of a purchasing group they do not buy for
  async findWritableDetailOrThrow(id: string): Promise<PurchaseOrderRow> {
    const po = await this.findDetailOrThrow(id);
    this.assertCallersGroup(po);
    return po;
  }

  // Rejects acting on a PO of a purchasing group the caller does not buy for; they can still see it
  assertCallersGroup(po: Pick<PurchaseOrderRow, 'poNumber' | 'isCallersGroup'>): void {
    if (po.isCallersGroup) return;
    throw new ForbiddenException({
      label: 'Another Desk’s Order',
      detail: `"${po.poNumber}" belongs to another purchasing group; only its buyers can change it.`,
    });
  }

  // Rejects marking a PO delivery completed unless it is confirmed
  assertDeliveryCompletable(po: Pick<PurchaseOrder, 'poNumber' | 'status'>): void {
    if (po.status === PurchaseOrderStatusValues.CONFIRMED) return;
    throw new BadRequestException({
      label: 'Cannot Mark Delivery Completed',
      detail: `"${po.poNumber}" is ${po.status}; only a confirmed purchase order can be marked delivery completed.`,
    });
  }

  // Returns the rate a PO stores: one to one in the legal entity's own currency, the given one in any other
  resolveExchangeRateOrThrow(
    currencyCode: string,
    leCurrencyCode: string,
    exchangeRate: ExchangeRatio | undefined,
  ): ExchangeRatio {
    if (currencyCode === leCurrencyCode) return UNIT_EXCHANGE_RATIO;
    if (exchangeRate !== undefined) return reducedExchangeRatio(exchangeRate);
    throw new ValidationException({
      label: 'Exchange Rate Required',
      detail: `The order is in ${currencyCode}; enter what ${currencyCode} is worth in ${leCurrencyCode}.`,
      errors: [{ field: 'exchangeRate', message: `1 ${currencyCode} in ${leCurrencyCode}` }],
    });
  }

  // Deletes a draft purchase order
  async delete(po: PurchaseOrderRow): Promise<SuccessResponseDto> {
    if (po.status !== PurchaseOrderStatusValues.DRAFT) {
      throw new BadRequestException({ label: 'Cannot Delete', detail: 'Only draft purchase orders can be deleted.' });
    }
    await this.repository.delete(po.id);
    this.logger.log(`Deleted PO ${po.poNumber} (${po.id})`);
    return { success: true, message: `Purchase order "${po.poNumber}" deleted successfully.` };
  }

  // Deletes a confirmed PO a direct receipt or invoice drafted once nothing names it any more and none of its receipts is
  // posted, with its lines and their schedule lines, in the caller's transaction
  async deleteUnused(po: PurchaseOrderRow): Promise<void> {
    if (po.hasPostedGoodsReceipt) {
      throw new ConflictException({
        label: 'Cannot Delete',
        detail: `"${po.poNumber}" has a posted goods receipt, so it stays.`,
      });
    }
    await this.repository.delete(po.id);
    this.logger.log(`Deleted PO ${po.poNumber} (${po.id}) its direct receipt drafted`);
  }

  // Picks the purchasing settings a PO copies from its supplier's terms in force at the site
  private static enrollmentSnapshot(enrollment: PurchaseOrderEnrollmentSnapshot): PurchaseOrderEnrollmentSnapshot {
    return {
      ordering: enrollment.ordering,
      approvalEnabled: enrollment.approvalEnabled,
      approvalThreshold: enrollment.approvalThreshold,
      approvalCurrencyCode: enrollment.approvalCurrencyCode,
      qualityCheckEnabled: enrollment.qualityCheckEnabled,
    };
  }

  // Picks the supplier contact a PO copies from its supplier's terms
  private static contactSnapshot(contact: PurchaseOrderContactSnapshot): PurchaseOrderContactSnapshot {
    return {
      orderContactName: contact.orderContactName,
      orderEmail: contact.orderEmail,
      orderPhone: contact.orderPhone,
      orderAddress: contact.orderAddress,
    };
  }

  // Rejects a status the PO cannot move to from where it is
  private assertTransition(po: Pick<PurchaseOrder, 'status'>, next: PurchaseOrderStatus, label: string): void {
    if (PurchaseOrdersDomainService.STATUS_TRANSITIONS[po.status].includes(next)) return;
    throw new BadRequestException({ label, detail: `A ${po.status} purchase order cannot move to ${next}.` });
  }

  // Rejects an approval action on a PO that is not in the status it needs (409)
  private assertInStatus(
    po: Pick<PurchaseOrder, 'poNumber' | 'status'>,
    status: PurchaseOrderStatus,
    label: string,
  ): void {
    if (po.status === status) return;
    throw new ConflictException({ label, detail: `"${po.poNumber}" is ${po.status}, not ${status}.` });
  }

  // Rejects a header change while the PO waits for approval or is approved; it goes back to draft first
  private assertNotInApproval(po: Pick<PurchaseOrder, 'poNumber' | 'status'>, label: string): void {
    if (!PurchaseOrdersDomainService.IN_APPROVAL_STATUSES.includes(po.status)) return;
    throw new BadRequestException({
      label,
      detail: `"${po.poNumber}" is waiting for approval or approved; it can be changed again once it is back in draft.`,
    });
  }

  // Rejects cancelling a PO goods have been received against; its delivery is marked completed instead
  private assertCancellable(po: Pick<PurchaseOrder, 'poNumber' | 'receiptStatus'>): void {
    if (po.receiptStatus === PurchaseOrderReceiptStatusValues.NOT_RECEIVED) return;
    throw new BadRequestException({
      label: 'Cannot Cancel',
      detail: `Goods have been received against "${po.poNumber}". Mark its delivery completed instead.`,
    });
  }

  // Rejects a change to what the PO's receipts are costed at once one of them is posted
  private assertPricingUnlocked(po: Pick<PurchaseOrderRow, 'poNumber' | 'hasPostedGoodsReceipt'>, label: string): void {
    if (!po.hasPostedGoodsReceipt) return;
    throw new BadRequestException({
      label,
      detail: `A goods receipt of "${po.poNumber}" is posted, so its supplier, prices and rates are locked.`,
    });
  }

  // Rejects a supplier change unless the PO is a draft without lines and none of its receipts is posted
  private assertSupplierChangeable(po: PurchaseOrderRow): void {
    if (po.status !== PurchaseOrderStatusValues.DRAFT) {
      throw new BadRequestException({
        label: 'Cannot Change Supplier',
        detail: 'The supplier can only be changed while the purchase order is a draft.',
      });
    }
    if (po.itemCount > 0) {
      throw new BadRequestException({
        label: 'Cannot Change Supplier',
        detail: 'Remove all line items before changing the supplier.',
      });
    }
    this.assertPricingUnlocked(po, 'Cannot Change Supplier');
  }

  // Rejects a tax date change once the PO is past confirmation or one of its receipts is posted
  private assertTaxDateEditable(po: Pick<PurchaseOrderRow, 'poNumber' | 'status' | 'hasPostedGoodsReceipt'>): void {
    const isEditableStatus = PurchaseOrdersDomainService.TAX_DATE_EDITABLE_STATUSES.includes(po.status);
    if (isEditableStatus && !po.hasPostedGoodsReceipt) return;
    throw new BadRequestException({
      label: 'Cannot Change Tax Date',
      detail: `"${po.poNumber}" is ${po.status} or has a posted goods receipt, so its tax date is locked.`,
      errors: [{ field: 'taxDate', message: 'Locked' }],
    });
  }

  // The purchasing organization whose terms a PO's supplier is bought on, refusing a PO raised in none
  static termsScopeOf(po: Pick<PurchaseOrder, 'purchasingOrganizationId' | 'legalEntityId'>): {
    purchasingOrganizationId: string;
    legalEntityId: string;
  } {
    return {
      purchasingOrganizationId: PurchaseOrdersDomainService.purchasingOrgIdOf(po.purchasingOrganizationId),
      legalEntityId: po.legalEntityId,
    };
  }

  // A PO's purchasing organization, refusing a PO raised in none
  static purchasingOrgIdOf(purchasingOrganizationId: string | null): string {
    if (purchasingOrganizationId) return purchasingOrganizationId;
    throw new BadRequestException({
      label: 'No Purchasing Organization',
      detail: 'This purchase order was raised outside a purchasing organization, so it has no supplier terms.',
    });
  }
}
