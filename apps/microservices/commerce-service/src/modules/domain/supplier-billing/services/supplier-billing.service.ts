import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, desc, or } from '@vritti/api-sdk/drizzle-orm';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ValidationException,
} from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { formatISO } from 'date-fns';
import {
  type ExchangeRatio,
  isUnitExchangeRatio,
  parties,
  reducedExchangeRatio,
  type SupplierBilling,
  type SupplierBillingDocumentType,
  SupplierBillingDocumentTypeValues,
  type SupplierBillingLine,
  SupplierBillingLineTypeValues,
  SupplierBillingPaymentStatusValues,
  type SupplierBillingSource,
  SupplierBillingSourceValues,
  SupplierBillingStatusValues,
  supplierBilling,
  UNIT_EXCHANGE_RATIO,
} from '@/db/schema';
import { InvoiceableDeliveryCostDto } from '../dto/entity/invoiceable-delivery-cost.dto';
import {
  InvoiceableGoodsReceiptDto,
  type InvoiceableGoodsReceiptWithRatiosDto,
} from '../dto/entity/invoiceable-goods-receipt.dto';
import {
  InvoiceableImportCostDto,
  type InvoiceableImportsDto,
  openDutyOf,
  ReimbursableDutyDto,
} from '../dto/entity/invoiceable-imports.dto';
import { InvoiceableOrderLineDto } from '../dto/entity/invoiceable-order-line.dto';
import { PurchaseOrderBillingSummaryDto } from '../dto/entity/purchase-order-billing-summary.dto';
import { SupplierBillingDetailDto, SupplierBillingDto } from '../dto/entity/supplier-billing.dto';
import { SupplierBillingCountsDto } from '../dto/entity/supplier-billing-counts.dto';
import { SupplierBillingHoldDto } from '../dto/entity/supplier-billing-hold.dto';
import { SupplierBillingLineDto } from '../dto/entity/supplier-billing-line.dto';
import type {
  CreateIntercompanyBillingInput,
  CreateIntercompanyCreditNoteInput,
} from '../dto/request/create-intercompany-billing.dto';
import type { CreateSupplierBillingDto } from '../dto/request/create-supplier-billing.dto';
import type { UpdateSupplierBillingDto } from '../dto/request/update-supplier-billing.dto';
import {
  type InvoiceableGoodsReceiptFilter,
  type InvoiceableGoodsReceiptRow,
  InvoiceableGoodsReceiptsRepository,
} from '../repositories/invoiceable-goods-receipts.repository';
import { InvoiceableImportsRepository } from '../repositories/invoiceable-imports.repository';
import {
  SupplierBillingDomainRepository,
  type SupplierBillingRow,
  type SupplierBillingScope,
} from '../repositories/supplier-billing.repository';
import { SupplierBillingHoldsDomainRepository } from '../repositories/supplier-billing-holds.repository';
import { SupplierBillingLinesDomainRepository } from '../repositories/supplier-billing-lines.repository';

export interface SupplierBillingCreateContext {
  siteId?: string | null;
  legalEntityId?: string;
  leCurrencyCode: string;
  supplierCurrencyCode: string;
  supplierCurrencyCodes: string[];
  paymentTermId: string;
  dueDate: string;
  partyTaxRegistrationId: string | null;
  // SELF_INVOICED when we bill ourselves on the supplier's behalf from its receipts; ENTERED otherwise
  source?: SupplierBillingSource;
}

export interface SupplierBillingInvoicingMove {
  purchaseOrderItemId: string;
  invoicedPrimaryQty: number;
}

@Injectable()
export class SupplierBillingDomainService {
  private readonly logger = new Logger(SupplierBillingDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    documentType: { column: supplierBilling.documentType, type: 'string' },
    documentNumber: { column: supplierBilling.documentNumber, type: 'string' },
    documentDate: { column: supplierBilling.documentDate, type: 'string' },
    taxDate: { column: supplierBilling.taxDate, type: 'string' },
    dueDate: { column: supplierBilling.dueDate, type: 'string' },
    status: { column: supplierBilling.status, type: 'string' },
    paymentStatus: { column: supplierBilling.paymentStatus, type: 'string' },
    source: { column: supplierBilling.source, type: 'string' },
    openHoldCount: { column: supplierBilling.openHoldCount, type: 'number' },
    supplierName: { column: parties.displayName, type: 'string' },
    sites: { column: supplierBilling.siteId, type: 'string' },
  };

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    documentNumber: SupplierBillingDomainService.FIELD_MAP.documentNumber,
    supplierName: SupplierBillingDomainService.FIELD_MAP.supplierName,
  };

  constructor(
    private readonly repository: SupplierBillingDomainRepository,
    private readonly linesRepository: SupplierBillingLinesDomainRepository,
    private readonly holdsRepository: SupplierBillingHoldsDomainRepository,
    private readonly invoiceableRepository: InvoiceableGoodsReceiptsRepository,
    private readonly importsRepository: InvoiceableImportsRepository,
  ) {}

  // Records a draft invoice of a supplier at the legal entity (for one of its sites when named) in one of the supplier's
  // currencies, due by the payment term the caller resolved
  async create(
    dto: CreateSupplierBillingDto,
    context: SupplierBillingCreateContext,
  ): Promise<CreateResponseDto<SupplierBillingDto>> {
    const currencyCode = dto.currencyCode ?? context.supplierCurrencyCode;
    this.assertTradesIn(currencyCode, context.supplierCurrencyCodes);
    const exchangeRate = this.resolveExchangeRateOrThrow(currencyCode, context.leCurrencyCode, dto.exchangeRate);
    await this.assertDocumentNumberFree(dto.supplierId, SupplierBillingDocumentTypeValues.INVOICE, dto.documentNumber);

    const entity = await this.repository.create({
      ...(context.legalEntityId ? { legalEntityId: context.legalEntityId } : {}),
      siteId: context.siteId ?? null,
      supplierId: dto.supplierId,
      partyTaxRegistrationId: context.partyTaxRegistrationId,
      documentType: SupplierBillingDocumentTypeValues.INVOICE,
      source: context.source ?? SupplierBillingSourceValues.ENTERED,
      documentNumber: dto.documentNumber,
      documentDate: dto.documentDate,
      taxDate: dto.taxDate ?? dto.documentDate,
      currencyCode,
      exchangeRate,
      paymentTermId: context.paymentTermId,
      dueDate: context.dueDate,
      status: SupplierBillingStatusValues.DRAFT,
      notes: dto.notes,
    });
    this.logger.log(`Created supplier invoice ${entity.documentNumber} (${entity.id}) at site ${context.siteId}`);
    return {
      success: true,
      message: `Invoice "${entity.documentNumber}" created as a draft.`,
      data: SupplierBillingDto.from(await this.findDetailOrThrow(entity.id)),
    };
  }

  // Books the tax invoice another of our companies' sites raised for what it shipped to one of the legal entity's sites,
  // posted as it stands in the caller's transaction: the same number, dates, due date, totals and tax line by line, each
  // line on the PO line it bills; it is matched against what the site receives, never edited
  async createIntercompany(input: CreateIntercompanyBillingInput): Promise<{ id: string; documentNumber: string }> {
    await this.assertDocumentNumberFree(
      input.supplierId,
      SupplierBillingDocumentTypeValues.INVOICE,
      input.documentNumber,
    );
    const billing = await this.repository.create({
      legalEntityId: input.legalEntityId,
      siteId: input.siteId,
      supplierId: input.supplierId,
      partyTaxRegistrationId: input.partyTaxRegistrationId,
      documentType: SupplierBillingDocumentTypeValues.INVOICE,
      source: SupplierBillingSourceValues.INTERCOMPANY,
      customerBillingId: input.customerBillingId,
      documentNumber: input.documentNumber,
      documentDate: input.documentDate,
      taxDate: input.documentDate,
      currencyCode: input.currencyCode,
      exchangeRate: UNIT_EXCHANGE_RATIO,
      paymentTermId: input.payment ? input.payment.paymentTermId : null,
      dueDate: input.payment ? input.payment.dueDate : null,
      paymentStatus: input.payment ? SupplierBillingPaymentStatusValues.UNPAID : null,
      status: SupplierBillingStatusValues.POSTED,
      subtotal: input.subtotal,
      taxAmount: input.taxAmount,
      totalAmount: input.totalAmount,
      postedBy: input.postedBy,
      postedAt: new Date(),
    });
    await this.linesRepository.createMany(
      input.lines.map((line) => ({
        supplierBillingId: billing.id,
        lineType: SupplierBillingLineTypeValues.ITEM,
        purchaseOrderItemId: line.purchaseOrderItemId,
        inventoryItemId: line.inventoryItemId,
        uomId: line.uomId,
        invoicedQty: Number(line.primaryQty),
        freeQty: 0,
        invoicedPrimaryQty: Number(line.orderPrimaryQty),
        freePrimaryQty: 0,
        unitPrice: line.unitPrice,
        taxAmount: line.taxAmount,
        lineTotal: line.lineTotal,
      })),
    );
    this.logger.log(`Booked intercompany invoice ${input.documentNumber} (${billing.id}) at site ${input.siteId}`);
    return { id: billing.id, documentNumber: billing.documentNumber };
  }

  // Books another legal entity's credit note on its invoice against the receiving legal entity's copy, posted as it
  // stands in the caller's transaction: the same number, date and tax line by line, each line on the PO line it credits;
  // what is owed on the copy drops by it
  async createIntercompanyCreditNote(input: CreateIntercompanyCreditNoteInput): Promise<{ id: string }> {
    const invoice = await this.findDetailOrThrow(input.correctsBillingId);
    await this.assertDocumentNumberFree(
      invoice.supplierId,
      SupplierBillingDocumentTypeValues.CREDIT_NOTE,
      input.documentNumber,
    );
    const creditNote = await this.repository.create({
      legalEntityId: invoice.legalEntityId,
      siteId: invoice.siteId,
      supplierId: invoice.supplierId,
      partyTaxRegistrationId: invoice.partyTaxRegistrationId,
      documentType: SupplierBillingDocumentTypeValues.CREDIT_NOTE,
      correctsBillingId: invoice.id,
      source: SupplierBillingSourceValues.INTERCOMPANY,
      customerBillingId: input.customerBillingId,
      documentNumber: input.documentNumber,
      documentDate: input.documentDate,
      taxDate: input.documentDate,
      currencyCode: invoice.currencyCode,
      exchangeRate: UNIT_EXCHANGE_RATIO,
      ...(invoice.paymentTermId === null
        ? { paymentTermId: null, dueDate: null, paymentStatus: null }
        : { paymentTermId: invoice.paymentTermId, dueDate: input.documentDate }),
      status: SupplierBillingStatusValues.POSTED,
      subtotal: input.subtotal,
      taxAmount: input.taxAmount,
      totalAmount: input.totalAmount,
      postedBy: input.postedBy,
      postedAt: new Date(),
    });
    await this.linesRepository.createMany(
      input.lines.map((line) => ({
        supplierBillingId: creditNote.id,
        lineType: SupplierBillingLineTypeValues.ITEM,
        purchaseOrderItemId: line.purchaseOrderItemId,
        inventoryItemId: line.inventoryItemId,
        uomId: line.uomId,
        invoicedQty: Number(line.primaryQty),
        freeQty: 0,
        invoicedPrimaryQty: Number(line.orderPrimaryQty),
        freePrimaryQty: 0,
        unitPrice: line.unitPrice,
        taxAmount: line.taxAmount,
        lineTotal: line.lineTotal,
      })),
    );
    this.logger.log(`Booked intercompany credit note ${input.documentNumber} on ${invoice.documentNumber}`);
    return { id: creditNote.id };
  }

  // Keeps the credit note of what a posted invoice bills and we refused in step with its refused lines, in the caller's
  // transaction: the invoice stays as printed and the note takes the refused lines off what is owed. A cancelled invoice,
  // or one with nothing refused, has none
  async syncRefusalCredit(invoice: Pick<SupplierBillingRow, 'id'>): Promise<void> {
    const current = await this.findDetailOrThrow(invoice.id);
    if (current.source !== SupplierBillingSourceValues.ENTERED) return;
    const note = await this.repository.findRefusalCredit(current.id);
    if (note) await this.repository.delete(note.id);
    const refused =
      current.status === SupplierBillingStatusValues.POSTED ? await this.linesRepository.findRefused(current.id) : [];
    if (refused.length === 0) return;
    const documentNumber = `${current.documentNumber}-R`;
    await this.assertDocumentNumberFree(
      current.supplierId,
      SupplierBillingDocumentTypeValues.CREDIT_NOTE,
      documentNumber,
    );
    const total = (amount: (line: SupplierBillingLine) => bigint) =>
      refused.reduce((sum, line) => sum + amount(line), 0n);
    const today = formatISO(new Date(), { representation: 'date' });
    const created = await this.repository.create({
      legalEntityId: current.legalEntityId,
      siteId: current.siteId,
      supplierId: current.supplierId,
      partyTaxRegistrationId: current.partyTaxRegistrationId,
      documentType: SupplierBillingDocumentTypeValues.CREDIT_NOTE,
      correctsBillingId: current.id,
      source: SupplierBillingSourceValues.ENTERED,
      documentNumber,
      documentDate: today,
      taxDate: today,
      currencyCode: current.currencyCode,
      exchangeRate: current.exchangeRate,
      paymentTermId: current.paymentTermId,
      dueDate: current.dueDate,
      paymentStatus: current.paymentStatus,
      status: SupplierBillingStatusValues.POSTED,
      subtotal: total((line) => line.lineTotal + line.discountAmount - line.taxAmount),
      discountAmount: total((line) => line.discountAmount),
      taxAmount: total((line) => line.taxAmount),
      totalAmount: total((line) => line.lineTotal),
      postedBy: current.postedBy,
      postedAt: new Date(),
      notes: `Billed on ${current.documentNumber} and not received`,
    });
    await this.linesRepository.createMany(
      refused.map(
        ({ id: _id, createdAt: _createdAt, updatedAt: _updatedAt, organizationId: _organizationId, ...line }) => ({
          ...line,
          supplierBillingId: created.id,
        }),
      ),
    );
    this.logger.log(`Credited ${refused.length} refused lines of supplier invoice ${current.documentNumber}`);
  }

  // Updates the header of a draft or posted invoice with the due date its new date gives, in the caller's transaction
  async update(
    invoice: SupplierBillingRow,
    data: UpdateSupplierBillingDto,
    dueDate: string,
  ): Promise<SuccessResponseDto> {
    const { id, ...fields } = data;
    await this.repository.update(id, { ...fields, dueDate });
    this.logger.log(`Updated supplier invoice ${invoice.documentNumber} (${id})`);
    return { success: true, message: `Invoice "${fields.documentNumber ?? invoice.documentNumber}" updated.` };
  }

  // Puts an invoice on a payment term and the due date it gives, in the caller's transaction
  async setPaymentTerm(
    invoice: Pick<SupplierBillingRow, 'id' | 'documentNumber'>,
    paymentTermId: string,
    dueDate: string,
  ): Promise<void> {
    await this.repository.update(invoice.id, { paymentTermId, dueDate });
    this.logger.log(`Moved supplier invoice ${invoice.documentNumber} onto payment term ${paymentTermId}`);
  }

  // Marks a draft posted by the given user, in the caller's transaction
  async post(invoice: SupplierBillingRow, postedBy: string | null): Promise<void> {
    await this.repository.update(invoice.id, {
      status: SupplierBillingStatusValues.POSTED,
      postedBy,
      postedAt: new Date(),
    });
    this.logger.log(`Posted supplier invoice ${invoice.documentNumber} (${invoice.id})`);
  }

  // Marks a draft or posted invoice cancelled, in the caller's transaction
  async cancel(invoice: SupplierBillingRow): Promise<void> {
    SupplierBillingDomainService.assertNotSelfInvoiceDraft(invoice, 'cancelled');
    if (
      invoice.source === SupplierBillingSourceValues.ENTERED &&
      invoice.documentType === SupplierBillingDocumentTypeValues.CREDIT_NOTE
    ) {
      throw new BadRequestException({
        label: 'Follows Its Invoice',
        detail: `"${invoice.documentNumber}" credits what is refused on its invoice; keep those lines waiting there instead.`,
      });
    }
    await this.repository.update(invoice.id, { status: SupplierBillingStatusValues.CANCELLED });
    this.logger.log(`Cancelled supplier invoice ${invoice.documentNumber} (${invoice.id})`);
  }

  // Returns an invoice with its lines and holds; the variance and the receipt lots' MRP are in the legal entity's currency
  async findById(
    id: string,
    leCurrencyCode: string,
    scope: SupplierBillingScope = {},
  ): Promise<SupplierBillingDetailDto> {
    const invoice = await this.findDetailOrThrow(id, scope);
    const lines = await this.linesRepository.findByInvoice(id);
    const holds = (await this.holdsRepository.findByInvoice(id)).map(SupplierBillingHoldDto.from);
    const holdsByLine = _.groupBy(holds, (hold) => hold.supplierBillingLineId ?? '');
    return SupplierBillingDetailDto.fromDetail(
      invoice,
      lines.map((line) =>
        SupplierBillingLineDto.from(line, holdsByLine[line.id] ?? [], invoice.currencyCode, leCurrencyCode),
      ),
      holds,
    );
  }

  // Returns one page of the invoices a view lists — the LE's sites, one supplier or those invoicing one purchase order
  async findForTable(
    state: TableState,
    scope: SupplierBillingScope = {},
  ): Promise<{ result: SupplierBillingDto[]; count: number }> {
    const fieldMap = SupplierBillingDomainService.FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { result, count } = await this.repository.findForTable(scope, {
      where: and(
        FilterProcessor.buildWhere(state.filters, fieldMap),
        or(
          FilterProcessor.buildSearch(state.search, SupplierBillingDomainService.SEARCH_FIELD_MAP),
          this.repository.matchesPurchaseOrderNumber(state.search),
        ),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [desc(supplierBilling.documentDate), desc(supplierBilling.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(SupplierBillingDto.from), count };
  }

  // Counts an invoice's lines and holds in the scope, one per tab of its detail page
  async findCounts(id: string, scope: SupplierBillingScope = {}): Promise<SupplierBillingCountsDto> {
    return SupplierBillingCountsDto.from(await this.repository.findCountsOrThrow(id, scope));
  }

  // Returns the payment term of the POs an invoice's lines invoice, or undefined when no line is on a PO with a term;
  // refuses an invoice whose lines invoice orders on different terms, as each order's term is what was agreed
  async findOrderPaymentTermId(
    invoice: Pick<SupplierBillingRow, 'id' | 'documentNumber'>,
  ): Promise<string | undefined> {
    const paymentTermIds = await this.repository.findOrderPaymentTermIds(invoice.id);
    if (paymentTermIds.length > 1) {
      throw new BadRequestException({
        label: 'Orders on Different Payment Terms',
        detail: `Invoice "${invoice.documentNumber}" invoices purchase orders on different payment terms; invoice each order's lines on its own invoice.`,
      });
    }
    return paymentTermIds[0];
  }

  // What goods receipts took of freight, insurance and customs that an invoice can settle: owed to its supplier at its
  // site (any site when it names none), and not settled in full or settled by the invoice itself
  async findInvoiceableDeliveryCosts(id: string): Promise<InvoiceableDeliveryCostDto[]> {
    const invoice = await this.findDetailOrThrow(id);
    const rows = await this.linesRepository.findInvoiceableDeliveryCosts({
      supplierBillingId: invoice.id,
      supplierId: invoice.supplierId,
      siteId: invoice.siteId,
    });
    return rows.map((row) => InvoiceableDeliveryCostDto.from(row));
  }

  // What of import consignments an invoice can charge: the costs its supplier bills that no invoice settles, and the
  // duty it paid customs for us in the invoice's currency
  async findInvoiceableImports(id: string): Promise<InvoiceableImportsDto> {
    const invoice = await this.findDetailOrThrow(id);
    const [costs, duties] = await Promise.all([
      this.importsRepository.findCosts(invoice),
      this.importsRepository.findDuties(invoice),
    ]);
    return {
      costs: costs.map((cost) => InvoiceableImportCostDto.from(cost)),
      duties: duties
        .filter((duty) => duty.currencyCode === invoice.currencyCode && openDutyOf(duty) > 0n)
        .map((duty) => ReimbursableDutyDto.from(duty)),
    };
  }

  // Returns the posted receipt lots (or items without lots) of a supplier's orders at a site still to invoice by hand —
  // self-invoiced orders are billed by our self-invoice instead — each with what turns its item into its display unit
  async findInvoiceableGoodsReceipts(
    filter: InvoiceableGoodsReceiptFilter,
    leCurrencyCode: string,
  ): Promise<InvoiceableGoodsReceiptWithRatiosDto[]> {
    const rows = await this.invoiceableRepository.findInvoiceable({
      ...filter,
      excludeSelfInvoiced: true,
    });
    return rows.map((row) => ({
      ...InvoiceableGoodsReceiptDto.from(row, leCurrencyCode),
      displayUnitRatios: row.displayUnitRatios,
    }));
  }

  // Returns the posted receipt lots (or items without lots) of a supplier's orders at a site still to invoice, with
  // their PO line's units, for invoicing them in full
  findInvoiceableGoodsReceiptRows(filter: InvoiceableGoodsReceiptFilter): Promise<InvoiceableGoodsReceiptRow[]> {
    return this.invoiceableRepository.findInvoiceable(filter);
  }

  // Returns a supplier's order lines at a site whose invoice may come before the goods, with what is left to invoice
  async findInvoiceableOrderLines(filter: { supplierId: string; siteId: string }): Promise<InvoiceableOrderLineDto[]> {
    return (await this.invoiceableRepository.findInvoiceableOrderLines(filter)).map(InvoiceableOrderLineDto.from);
  }

  // Returns the next number of our self-invoice series
  generateSelfInvoiceNumber(): Promise<string> {
    return this.repository.generateSelfInvoiceNumber();
  }

  // Returns the receipts an invoice's item lines bill
  async findGoodsReceiptIds(supplierBillingId: string): Promise<string[]> {
    const lines = await this.linesRepository.findByInvoice(supplierBillingId);
    return _.uniq(lines.flatMap((line) => (line.goodsReceiptId ? [line.goodsReceiptId] : [])));
  }

  // Returns the invoices invoicing a purchase's POs, with their purchases and whether they are a Receive with Invoice
  findForPurchase(purchaseId: string): Promise<SupplierBillingRow[]> {
    return this.repository.findForPurchase(purchaseId);
  }

  // Rejects a header change that repeats another invoice number of the supplier, moves the tax date of an invoice that is
  // no longer a draft, sets a rate that does not fit the invoice's currency or a registration not the supplier's
  async assertUpdatable(
    invoice: SupplierBillingRow,
    data: UpdateSupplierBillingDto,
    leCurrencyCode: string,
  ): Promise<void> {
    if (data.documentNumber !== undefined && data.documentNumber !== invoice.documentNumber) {
      SupplierBillingDomainService.assertNumberIsTheSuppliers(invoice);
      await this.assertDocumentNumberFree(invoice.supplierId, invoice.documentType, data.documentNumber, data.id);
    }
    if (data.taxDate !== undefined && data.taxDate !== invoice.taxDate) {
      this.assertTaxDateEditable(invoice);
    }
    if (data.exchangeRate !== undefined) {
      this.assertExchangeRateFits(invoice.currencyCode, leCurrencyCode, data.exchangeRate);
    }
    if (data.partyTaxRegistrationId) {
      await this.assertRegistrationOfSupplier(invoice.supplierId, data.partyTaxRegistrationId);
    }
  }

  // Rejects posting a draft without lines, at a rate that does not fit, with a line on an unposted receipt, with a
  // charge but no invoiced items to land it on, asking back more duty than customs charged, settling more of a delivery
  // cost than is left, or invoicing more of a receipt lot than was accepted across live invoices
  async assertPostable(invoice: SupplierBillingRow, leCurrencyCode: string): Promise<void> {
    if (invoice.lineCount === 0) {
      throw new BadRequestException({
        label: 'No lines',
        detail: `Add the invoiced lines to invoice "${invoice.documentNumber}" before posting it.`,
      });
    }
    this.assertExchangeRateFits(invoice.currencyCode, leCurrencyCode, invoice.exchangeRate);
    const unposted = await this.repository.findUnpostedReceiptNumbers(invoice.id);
    if (unposted.length > 0) {
      throw new BadRequestException({
        label: 'Receipt Not Posted',
        detail: `Post goods receipt ${unposted.join(', ')} before posting invoice "${invoice.documentNumber}".`,
      });
    }
    const invoicing = await this.linesRepository.findInvoicing(invoice.id);
    const lines = await this.linesRepository.findByInvoice(invoice.id);
    if (invoicing.length === 0 && lines.some((line) => line.lineType === SupplierBillingLineTypeValues.CHARGE)) {
      throw new BadRequestException({
        label: 'Charge Without Items',
        detail: 'A charge lands on the stock the invoice covers. Add the invoiced items before posting.',
      });
    }
    await this.assertDutyNotOverClaimed(lines);
    const overSettled = await this.linesRepository.findOverSettledDeliveryCost(invoice.id);
    if (overSettled) {
      throw new ConflictException({
        label: 'Delivery Cost Already Settled',
        detail: `Only ${new Decimal(overSettled.quantity).minus(overSettled.clearedQuantity).toString()} ${overSettled.primaryUomSymbol} of "${overSettled.inventoryItemName}" on ${overSettled.grNumber} are left to settle a delivery cost for; this invoice's lines settle more.`,
      });
    }
    const overInvoiced = (await this.invoiceableRepository.findInvoicedByInvoice(invoice.id)).find((receipt) =>
      new Decimal(receipt.invoicedPrimaryQty).gt(receipt.acceptedPrimaryQty),
    );
    if (overInvoiced) {
      throw new ConflictException({
        label: 'Invoiced More Than Received',
        detail: `${overInvoiced.lotNumber ? `Lot ${overInvoiced.lotNumber}` : `"${overInvoiced.inventoryItemName}"`} of ${overInvoiced.grNumber} is invoiced for ${overInvoiced.invoicedPrimaryQty} primary units across live invoices, but only ${overInvoiced.acceptedPrimaryQty} were accepted.`,
      });
    }
  }

  // Returns what an invoice invoices of each PO line (invoiced + free, in primary units) for the PO line counters
  async findInvoicingMoves(supplierBillingId: string): Promise<SupplierBillingInvoicingMove[]> {
    const lines = await this.linesRepository.findInvoicing(supplierBillingId);
    return Object.entries(_.groupBy(lines, 'purchaseOrderItemId')).map(([purchaseOrderItemId, orderLineLines]) => ({
      purchaseOrderItemId,
      invoicedPrimaryQty: orderLineLines
        .reduce(
          (total, line) => total.plus(line.invoicedPrimaryQty ?? 0).plus(line.freePrimaryQty ?? 0),
          new Decimal(0),
        )
        .toNumber(),
    }));
  }

  // Rolls up the live invoices invoicing a purchase order and the share of its due quantity invoiced
  async summaryForPurchaseOrder(purchaseOrderId: string): Promise<PurchaseOrderBillingSummaryDto> {
    return PurchaseOrderBillingSummaryDto.from(await this.repository.findPurchaseOrderSummary(purchaseOrderId));
  }

  // The receiving legal entity's copy of another legal entity's customer invoice, once booked
  findIntercompanyByCustomerBilling(customerBillingId: string): Promise<SupplierBillingRow | undefined> {
    return this.repository.findIntercompanyByCustomerBilling(customerBillingId);
  }

  // Loads an invoice in the scope with its names and line count, throwing when it is out of reach
  async findDetailOrThrow(id: string, scope: SupplierBillingScope = {}): Promise<SupplierBillingRow> {
    const invoice = await this.repository.findDetail(id, scope);
    if (!invoice) throw new NotFoundException('Supplier invoice not found.');
    return invoice;
  }

  // A cancelled invoice is history: its lines, holds and costs no longer change; another legal entity's invoice is
  // booked as it was raised, and changes only through that entity's credit notes
  async findEditableOrThrow(id: string): Promise<SupplierBillingRow> {
    const invoice = await this.findDetailOrThrow(id);
    if (invoice.source === SupplierBillingSourceValues.INTERCOMPANY) {
      throw new BadRequestException({
        label: 'Intercompany Invoice',
        detail: `Invoice "${invoice.documentNumber}" is another of our companies' invoice for what it shipped us; it can't be changed here.`,
      });
    }
    if (invoice.status !== SupplierBillingStatusValues.CANCELLED) {
      if (invoice.documentType === SupplierBillingDocumentTypeValues.INVOICE) return invoice;
      throw new BadRequestException({
        label: 'Follows Its Invoice',
        detail: `"${invoice.documentNumber}" follows the invoice it corrects; change it there.`,
      });
    }
    throw new BadRequestException({
      label: 'Invoice cancelled',
      detail: `Invoice "${invoice.documentNumber}" is cancelled and can no longer be changed.`,
    });
  }

  // Only a draft is posted or deleted; a posted invoice is edited in place or cancelled
  async findDraftOrThrow(id: string, action: 'post' | 'delete'): Promise<SupplierBillingRow> {
    const invoice = await this.findDetailOrThrow(id);
    if (invoice.status === SupplierBillingStatusValues.DRAFT) return invoice;
    const status = invoice.status.toLowerCase();
    const detail =
      action === 'post'
        ? `Invoice "${invoice.documentNumber}" is already ${status}.`
        : `Invoice "${invoice.documentNumber}" is ${status}; cancel it instead of deleting it.`;
    throw new BadRequestException({ label: 'Invoice is not a draft', detail });
  }

  // Deletes a draft invoice with its lines and holds
  async delete(invoice: SupplierBillingRow): Promise<SuccessResponseDto> {
    SupplierBillingDomainService.assertNotSelfInvoiceDraft(invoice, 'deleted');
    await this.repository.delete(invoice.id);
    this.logger.log(`Deleted supplier invoice ${invoice.documentNumber} (${invoice.id})`);
    return { success: true, message: `Invoice "${invoice.documentNumber}" deleted.` };
  }

  // Rejects asking back more duty on a consignment than customs charged, as an amendment may have lowered it since
  private async assertDutyNotOverClaimed(lines: Pick<SupplierBillingLine, 'customsDeclarationId'>[]): Promise<void> {
    for (const declarationId of _.uniq(lines.flatMap((line) => line.customsDeclarationId ?? []))) {
      const duty = await this.importsRepository.findDutyOf(declarationId);
      if (!duty || BigInt(duty.claimed) <= BigInt(duty.assessed)) continue;
      throw new ConflictException({
        label: 'More Than Customs Charged',
        detail: `Invoices ask back more duty on "${duty.consignmentNumber}" than customs charged on "${duty.declarationNumber}".`,
      });
    }
  }

  // Rejects a tax date change on an invoice that is no longer a draft
  private assertTaxDateEditable(invoice: Pick<SupplierBilling, 'documentNumber' | 'status'>): void {
    if (invoice.status === SupplierBillingStatusValues.DRAFT) return;
    throw new BadRequestException({
      label: 'Tax Date Locked',
      detail: `Invoice "${invoice.documentNumber}" is ${invoice.status.toLowerCase()}; its tax date can change only while it is a draft.`,
      errors: [{ field: 'taxDate', message: 'Locked once posted' }],
    });
  }

  // A supplier numbers each kind of document uniquely, so a repeated number is the same document entered twice
  private async assertDocumentNumberFree(
    supplierId: string,
    documentType: SupplierBillingDocumentType,
    documentNumber: string,
    excludeId?: string,
  ): Promise<void> {
    const isTaken = await this.repository.isDocumentNumberTaken(supplierId, documentType, documentNumber, excludeId);
    if (!isTaken) return;
    throw new ConflictException({
      label: 'Invoice already entered',
      detail: `This supplier already has an invoice numbered "${documentNumber}".`,
      errors: [{ field: 'documentNumber', message: 'Already entered for this supplier' }],
    });
  }

  // Rejects dropping a self-invoice draft: it is the only bill of its receipts, which manual invoicing never offers
  private static assertNotSelfInvoiceDraft(invoice: SupplierBillingRow, action: 'cancelled' | 'deleted'): void {
    if (
      invoice.source !== SupplierBillingSourceValues.SELF_INVOICED ||
      invoice.status !== SupplierBillingStatusValues.DRAFT
    ) {
      return;
    }
    throw new BadRequestException({
      label: 'Self-Invoice Draft Kept',
      detail: `${invoice.documentNumber} is the only bill of its receipts, so it can't be ${action}; correct its lines and post it.`,
    });
  }

  // Rejects renumbering a self-invoice: its number is ours, from our own series
  private static assertNumberIsTheSuppliers(invoice: SupplierBillingRow): void {
    if (invoice.source !== SupplierBillingSourceValues.SELF_INVOICED) return;
    throw new BadRequestException({
      label: 'Self-Invoice Number Is Ours',
      detail: `${invoice.documentNumber} is numbered from our self-invoice series, so it keeps its number.`,
      errors: [{ field: 'documentNumber', message: 'Numbered by us' }],
    });
  }

  // Rejects a currency the supplier does not trade in
  private assertTradesIn(currencyCode: string, supplierCurrencies: string[]): void {
    if (supplierCurrencies.includes(currencyCode)) return;
    throw new ValidationException({
      label: 'Currency Not Accepted',
      detail: `This supplier trades in ${supplierCurrencies.join(', ')}, not ${currencyCode}.`,
      errors: [{ field: 'currencyCode', message: "Not one of the supplier's currencies" }],
    });
  }

  // Returns the rate an invoice stores: 1 in the legal entity's own currency, the given one in any other
  private resolveExchangeRateOrThrow(
    currencyCode: string,
    leCurrencyCode: string,
    exchangeRate: ExchangeRatio | undefined,
  ): ExchangeRatio {
    if (currencyCode === leCurrencyCode) return UNIT_EXCHANGE_RATIO;
    if (exchangeRate !== undefined) return reducedExchangeRatio(exchangeRate);
    throw new ValidationException({
      label: 'Exchange Rate Required',
      detail: `The invoice is in ${currencyCode}; enter what ${currencyCode} is worth in ${leCurrencyCode}.`,
      errors: [{ field: 'exchangeRate', message: `1 ${currencyCode} in ${leCurrencyCode}` }],
    });
  }

  // An invoice in the legal entity's own currency converts at 1; only a foreign-currency invoice takes another rate
  private assertExchangeRateFits(currencyCode: string, leCurrencyCode: string, exchangeRate: ExchangeRatio): void {
    if (currencyCode !== leCurrencyCode || isUnitExchangeRatio(exchangeRate)) return;
    throw new BadRequestException({
      label: 'Exchange rate is 1',
      detail: `The invoice is in ${leCurrencyCode}, the legal entity's currency, so its exchange rate is always 1.`,
      errors: [{ field: 'exchangeRate', message: 'Must be 1' }],
    });
  }

  // Rejects a tax registration that is not one of the supplier's party
  private async assertRegistrationOfSupplier(supplierId: string, partyTaxRegistrationId: string): Promise<void> {
    if (await this.repository.isRegistrationOfSupplier(supplierId, partyTaxRegistrationId)) return;
    throw new BadRequestException({
      label: 'Invalid Registration',
      detail: 'The selected tax registration does not belong to this supplier.',
      errors: [{ field: 'partyTaxRegistrationId', message: 'Not a registration of this supplier' }],
    });
  }
}
