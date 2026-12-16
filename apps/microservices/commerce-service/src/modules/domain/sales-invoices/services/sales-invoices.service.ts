import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, desc, eq, isNull, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type NewSalesInvoiceLineTax,
  SalesInvoiceDocumentTypeValues,
  type SalesInvoiceLine,
  SalesInvoicePaymentStatusValues,
  SalesInvoiceSourceTypeValues,
  salesInvoices,
  TaxRegistrationSchemeValues,
} from '@/db/schema';
import { IntercompanyBalanceDto } from '../dto/entity/intercompany-balance.dto';
import type { ResolvedLineTaxes } from '../dto/entity/resolved-taxes.dto';
import { SalesInvoiceDto } from '../dto/entity/sales-invoice.dto';
import { SalesInvoiceDetailDto } from '../dto/entity/sales-invoice-detail.dto';
import { type SalesInvoiceView, SalesInvoiceViewValues } from '../dto/entity/sales-invoice-view';
import type {
  CreatedTransferIssueInvoice,
  CreateTransferIssueInvoiceInput,
} from '../dto/request/create-transfer-issue-invoice.dto';
import type { SetSalesInvoiceEInvoiceDto } from '../dto/request/set-sales-invoice-e-invoice.dto';
import { SalesInvoiceLinesDomainRepository } from '../repositories/sales-invoice-lines.repository';
import {
  type InvoiceItem,
  type InvoiceRegistration,
  type InvoiceUnit,
  SalesInvoicesDomainRepository,
} from '../repositories/sales-invoices.repository';
import { InvoiceNumbersDomainService } from './invoice-numbers.service';
import { SalesInvoicePaymentsDomainService } from './sales-invoice-payments.service';
import { TaxResolutionDomainService } from './tax-resolution.service';

interface InvoiceParties {
  seller: InvoiceRegistration & { partyLegalName: string };
  buyer: InvoiceRegistration & { partyLegalName: string };
}

@Injectable()
export class SalesInvoicesDomainService {
  private readonly logger = new Logger(SalesInvoicesDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    invoiceNumber: { column: salesInvoices.invoiceNumber, type: 'string' },
    sellerRegistrationNumber: { column: salesInvoices.sellerRegistrationNumber, type: 'string' },
    buyerRegistrationNumber: { column: salesInvoices.buyerRegistrationNumber, type: 'string' },
  };

  private static readonly FILTER_FIELD_MAP: FieldMap = {
    invoiceDate: { column: salesInvoices.invoiceDate, type: 'string' },
    documentType: { column: salesInvoices.documentType, type: 'string' },
    paymentStatus: { column: salesInvoices.paymentStatus, type: 'string' },
    dueDate: { column: salesInvoices.dueDate, type: 'string' },
    sourceType: { column: salesInvoices.sourceType, type: 'string' },
    siteId: { column: salesInvoices.siteId, type: 'string' },
    buyerSiteId: { column: salesInvoices.buyerSiteId, type: 'string' },
    createdAt: { column: salesInvoices.createdAt, type: 'string' },
  };

  constructor(
    private readonly repository: SalesInvoicesDomainRepository,
    private readonly linesRepository: SalesInvoiceLinesDomainRepository,
    private readonly taxResolution: TaxResolutionDomainService,
    private readonly invoiceNumbers: InvoiceNumbersDomainService,
    private readonly paymentsService: SalesInvoicePaymentsDomainService,
  ) {}

  // Raises the supplying site's tax invoice for a stock transfer issue to a site under another registration: taxes each
  // line, numbers it in the seller registration's series and writes it in the caller's transaction; to another legal
  // entity it is a sale, owed by its due date
  async createForTransferIssue(input: CreateTransferIssueInvoiceInput): Promise<CreatedTransferIssueInvoice> {
    this.assertLines(input);
    const { seller, buyer } = await this.requireParties(input);
    const [items, units] = await Promise.all([
      this.requireItems(input.lines.map((line) => line.inventoryItemId)),
      this.requireUnits(input.lines.map((line) => line.uomId)),
    ]);

    const unitPrices = input.lines.map((line) => this.unitPrice(line.taxableValue, line.unitQty));
    const resolved = await this.taxResolution.resolve({
      countryCode: seller.countryCode,
      taxDate: input.invoiceDate,
      currencyCode: input.currencyCode,
      placeOfSupplyJurisdictionId: buyer.jurisdictionId,
      sameJurisdiction: seller.jurisdictionId === buyer.jurisdictionId,
      lines: input.lines.map((line, index) => {
        const item = items.get(line.inventoryItemId) as InvoiceItem;
        return {
          inventoryItemId: item.id,
          itemName: item.name,
          taxClassId: item.taxClassId,
          unitPrice: unitPrices[index],
          taxableValue: line.taxableValue,
        };
      }),
    });

    const subtotal = resolved.reduce((sum, line) => sum + line.taxableValue, 0n);
    const taxAmount = resolved.reduce((sum, line) => sum + line.taxAmount, 0n);
    const totalAmount = subtotal + taxAmount;

    return this.repository.transaction(async () => {
      const invoiceNumber = await this.invoiceNumbers.next({
        sellerRegistrationId: seller.id,
        fiscalYearStartMonth: input.fiscalYearStartMonth,
        documentType: SalesInvoiceDocumentTypeValues.INVOICE,
        invoiceDate: input.invoiceDate,
      });
      const invoice = await this.repository.create({
        legalEntityId: input.legalEntityId,
        siteId: input.siteId,
        documentType: SalesInvoiceDocumentTypeValues.INVOICE,
        sourceType: SalesInvoiceSourceTypeValues.STOCK_TRANSFER_ISSUE,
        sourceId: input.sourceId,
        invoiceNumber,
        invoiceDate: input.invoiceDate,
        sellerRegistrationId: seller.id,
        buyerRegistrationId: buyer.id,
        buyerSiteId: input.buyerSiteId,
        buyerLegalEntityId: input.buyerLegalEntityId,
        placeOfSupplyJurisdictionId: buyer.jurisdictionId,
        sellerRegistrationNumber: seller.registrationNumber,
        sellerLegalName: seller.partyLegalName,
        sellerAddress: input.sellerAddress,
        buyerRegistrationNumber: buyer.registrationNumber,
        buyerLegalName: buyer.partyLegalName,
        buyerAddress: input.buyerAddress,
        currencyCode: input.currencyCode,
        subtotal,
        taxAmount,
        totalAmount,
        paymentTermId: input.payment ? input.payment.paymentTermId : null,
        dueDate: input.payment ? input.payment.dueDate : null,
        paymentStatus: input.payment ? SalesInvoicePaymentStatusValues.UNPAID : null,
        eInvoiceRequired: seller.eInvoicingRequired,
        createdBy: input.createdBy,
      });
      await this.createLines(invoice.id, input, items, units, unitPrices, resolved);
      this.logger.log(`Raised sales invoice ${invoiceNumber} for transfer issue ${input.sourceId}`);
      return {
        id: invoice.id,
        invoiceNumber,
        subtotal,
        taxAmount,
        totalAmount,
        lines: resolved.map((line, index) => ({
          unitPrice: unitPrices[index],
          taxableValue: line.taxableValue,
          taxAmount: line.taxAmount,
        })),
      };
    });
  }

  // Records the e-invoice reference the tax authority gave an invoice or credit note, entered once it is registered
  async setEInvoice(dto: SetSalesInvoiceEInvoiceDto, legalEntityId: string): Promise<SuccessResponseDto> {
    const invoice = await this.repository.findById(dto.id);
    if (!invoice) throw new NotFoundException('Sales invoice not found.');
    if (invoice.legalEntityId !== legalEntityId) {
      throw new BadRequestException({
        label: 'Not Your Invoice',
        detail: `${invoice.invoiceNumber} was raised by another company; it records the e-invoice reference.`,
      });
    }
    if (!invoice.eInvoiceRequired) {
      throw new BadRequestException({
        label: 'No E-Invoice Needed',
        detail: `The registration ${invoice.invoiceNumber} was raised under doesn't issue e-invoices.`,
      });
    }
    await this.repository.update(invoice.id, {
      eInvoiceReference: dto.reference,
      eInvoiceAckNumber: dto.ackNumber,
      eInvoiceAckDate: new Date(dto.ackDate),
    });
    this.logger.log(`Recorded the e-invoice reference of ${invoice.invoiceNumber}`);
    return { success: true, message: `E-invoice reference saved on ${invoice.invoiceNumber}.` };
  }

  // Returns an invoice with its lines, their taxes, its tax per component and, owed by another legal entity, its credit
  // notes, payments and what is still outstanding
  async findById(id: string): Promise<SalesInvoiceDetailDto> {
    const invoice = await this.repository.findDetailById(id);
    if (!invoice) throw new NotFoundException('Sales invoice not found.');
    const [lines, taxes, creditNotes, payments] = await Promise.all([
      this.linesRepository.findByInvoice(id),
      this.linesRepository.findTaxesByInvoice(id),
      this.repository.findCreditNotes(id),
      this.paymentsService.findByInvoice(id),
    ]);
    const outstanding = invoice.paymentStatus === null ? null : await this.paymentsService.findOutstanding(id);
    return SalesInvoiceDetailDto.from(invoice, lines, taxes, { creditNotes, payments, outstanding });
  }

  // Returns an invoice's lines in line order
  findLines(id: string): Promise<SalesInvoiceLine[]> {
    return this.linesRepository.findByInvoice(id);
  }

  // Returns one page of the invoices the site issued, or of those addressed to it, newest first by default
  findForTable(
    siteId: string,
    view: SalesInvoiceView,
    state: TableState,
  ): Promise<{ result: SalesInvoiceDto[]; count: number }> {
    const where =
      view === SalesInvoiceViewValues.RECEIVED
        ? eq(salesInvoices.buyerSiteId, siteId)
        : and(eq(salesInvoices.siteId, siteId), pendingOnly(view));
    return this.findPage(where, state);
  }

  // Returns one page of the invoices the legal entity issued, of those addressed to it, or of its own still waiting for
  // their e-invoice reference, newest first by default
  findForLegalEntityTable(
    legalEntityId: string,
    view: SalesInvoiceView,
    state: TableState,
  ): Promise<{ result: SalesInvoiceDto[]; count: number }> {
    const where =
      view === SalesInvoiceViewValues.RECEIVED
        ? eq(salesInvoices.buyerLegalEntityId, legalEntityId)
        : and(eq(salesInvoices.legalEntityId, legalEntityId), pendingOnly(view));
    return this.findPage(where, state);
  }

  // Returns what each legal entity's invoices to another come to, in each currency, and what is still outstanding
  async findIntercompanyBalances(): Promise<IntercompanyBalanceDto[]> {
    return (await this.repository.findIntercompanyBalances()).map((row) => IntercompanyBalanceDto.from(row));
  }

  // One page of invoices within the given reach, filtered, searched and sorted as the table asks
  private async findPage(
    where: SQL | undefined,
    state: TableState,
  ): Promise<{ result: SalesInvoiceDto[]; count: number }> {
    const fieldMap = { ...SalesInvoicesDomainService.SEARCH_FIELD_MAP, ...SalesInvoicesDomainService.FILTER_FIELD_MAP };
    const sort = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { limit = 20, offset = 0 } = state.pagination;
    const { result, count } = await this.repository.findForTable({
      where: and(
        where,
        FilterProcessor.buildWhere(state.filters, SalesInvoicesDomainService.FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, SalesInvoicesDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: sort.length > 0 ? sort : [desc(salesInvoices.invoiceDate), desc(salesInvoices.invoiceNumber)],
      limit,
      offset,
    });
    return { result: result.map((row) => SalesInvoiceDto.from(row)), count };
  }

  // Writes the invoice's lines, each with its unit's snapshot and its tax per component
  private async createLines(
    salesInvoiceId: string,
    input: CreateTransferIssueInvoiceInput,
    items: Map<string, InvoiceItem>,
    units: Map<string, InvoiceUnit>,
    unitPrices: bigint[],
    resolved: ResolvedLineTaxes[],
  ): Promise<void> {
    const lines = await this.linesRepository.createMany(
      input.lines.map((line, index) => {
        const item = items.get(line.inventoryItemId) as InvoiceItem;
        const taxes = resolved[index];
        return {
          salesInvoiceId,
          lineNumber: index + 1,
          stockTransferItemId: line.stockTransferItemId,
          inventoryItemId: item.id,
          itemName: item.name,
          itemSku: item.sku,
          commodityCode: item.commodityCode,
          uomId: line.uomId,
          uomSymbol: (units.get(line.uomId) as InvoiceUnit).symbol,
          unitQty: line.unitQty,
          stockQty: line.stockQty,
          unitPrice: unitPrices[index],
          taxableValue: taxes.taxableValue,
          taxAmount: taxes.taxAmount,
          lineTotal: taxes.taxableValue + taxes.taxAmount,
          taxClassId: taxes.taxClassId,
          taxGroupId: taxes.taxGroupId,
        };
      }),
    );
    const lineIds = new Map(lines.map((line) => [line.lineNumber, line.id]));
    await this.linesRepository.createTaxes(
      resolved.flatMap((line, index) =>
        line.taxes.map(
          (tax): NewSalesInvoiceLineTax => ({
            salesInvoiceLineId: lineIds.get(index + 1) as string,
            taxComponentId: tax.taxComponentId,
            componentCode: tax.componentCode,
            componentName: tax.componentName,
            rate: tax.rate,
            taxableValue: tax.taxableValue,
            taxAmount: tax.taxAmount,
          }),
        ),
      ),
    );
  }

  // An invoice needs at least one line, each with a positive quantity and a taxable value of zero or more
  private assertLines(input: CreateTransferIssueInvoiceInput): void {
    if (input.lines.length === 0) {
      throw new BadRequestException({ label: 'No Lines', detail: 'An invoice needs at least one line.' });
    }
    const invalid = input.lines.findIndex(
      (line) => new Decimal(line.unitQty).lte(0) || new Decimal(line.stockQty).lte(0) || line.taxableValue < 0n,
    );
    if (invalid >= 0) {
      throw new BadRequestException({
        label: 'Invalid Invoice Line',
        detail: `Line ${invalid + 1} needs a quantity above zero and a taxable value of zero or more.`,
        errors: [{ field: `lines.${invalid}`, message: 'Invalid quantity or value' }],
      });
    }
  }

  // Loads the seller and buyer registrations: each active, held by its legal entity's party, distinct, in one country and
  // on the regular scheme, which is all this invoice handles
  private async requireParties(input: CreateTransferIssueInvoiceInput): Promise<InvoiceParties> {
    if (input.sellerRegistrationId === input.buyerRegistrationId) {
      throw new BadRequestException({
        label: 'Same Registration',
        detail: 'Both sites are under one tax registration, so the transfer is not a supply and takes no tax invoice.',
      });
    }
    const registrations = await this.repository.findRegistrations([
      input.sellerRegistrationId,
      input.buyerRegistrationId,
    ]);
    const seller = this.requireRegistration(registrations, input.sellerRegistrationId, input.legalEntityId, 'Seller');
    const buyer = this.requireRegistration(registrations, input.buyerRegistrationId, input.buyerLegalEntityId, 'Buyer');
    if (seller.countryCode !== buyer.countryCode) {
      throw new BadRequestException({
        label: 'Cross-Border Invoice',
        detail: `The seller is registered in ${seller.countryCode} and the buyer in ${buyer.countryCode}; invoices across borders aren't supported yet.`,
      });
    }
    return { seller, buyer };
  }

  // Finds one registration and checks it may appear on the invoice for its side
  private requireRegistration(
    registrations: InvoiceRegistration[],
    id: string,
    legalEntityId: string,
    side: 'Seller' | 'Buyer',
  ): InvoiceRegistration & { partyLegalName: string } {
    const registration = registrations.find((candidate) => candidate.id === id);
    if (!registration || registration.partyLegalEntityId !== legalEntityId) {
      throw new BadRequestException({
        label: `${side} Registration Not Found`,
        detail: `The ${side.toLowerCase()}'s tax registration isn't one of its legal entity's registrations.`,
      });
    }
    if (!registration.isActive) {
      throw new BadRequestException({
        label: `${side} Registration Inactive`,
        detail: `${registration.registrationNumber} is inactive; activate it before invoicing under it.`,
      });
    }
    if (registration.scheme !== TaxRegistrationSchemeValues.REGULAR) {
      throw new BadRequestException({
        label: 'Registration Scheme Not Supported',
        detail: `${registration.registrationNumber} is on the ${registration.scheme} scheme; only regular registrations can be invoiced for now.`,
      });
    }
    const { partyLegalName } = registration;
    if (partyLegalName === null) {
      throw new BadRequestException({
        label: `${side} Has No Legal Name`,
        detail: `Add the legal name of the company holding ${registration.registrationNumber}.`,
      });
    }
    return { ...registration, partyLegalName };
  }

  // Loads the lines' inventory items by id, refusing when one no longer exists
  private async requireItems(ids: string[]): Promise<Map<string, InvoiceItem>> {
    const unique = [...new Set(ids)];
    const items = new Map((await this.repository.findItems(unique)).map((item) => [item.id, item]));
    if (unique.some((id) => !items.has(id))) throw new NotFoundException('Inventory item not found.');
    return items;
  }

  // Loads the lines' units by id, refusing when one no longer exists
  private async requireUnits(ids: string[]): Promise<Map<string, InvoiceUnit>> {
    const unique = [...new Set(ids)];
    const units = new Map((await this.repository.findUnits(unique)).map((unit) => [unit.id, unit]));
    if (unique.some((id) => !units.has(id))) throw new NotFoundException('Unit of measure not found.');
    return units;
  }

  // The price of one unit of the line's unit: its taxable value over its quantity, rounded half up to minor units
  private unitPrice(taxableValue: bigint, unitQty: string): bigint {
    return BigInt(
      new Decimal(taxableValue.toString()).div(unitQty).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0),
    );
  }
}

// Narrows the invoices a legal entity or site issued to those still waiting for the e-invoice reference they need
function pendingOnly(view: SalesInvoiceView): SQL | undefined {
  if (view !== SalesInvoiceViewValues.E_INVOICE_PENDING) return undefined;
  return and(eq(salesInvoices.eInvoiceRequired, true), isNull(salesInvoices.eInvoiceReference));
}
