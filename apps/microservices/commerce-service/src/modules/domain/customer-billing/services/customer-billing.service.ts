import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, desc, eq, isNull, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type CustomerBilling,
  CustomerBillingDocumentTypeValues,
  type CustomerBillingLine,
  CustomerBillingLineTypeValues,
  CustomerBillingPaymentStatusValues,
  customerBilling,
  type NewCustomerBilling,
  type NewCustomerBillingLineTax,
  TaxRegistrationSchemeValues,
} from '@/db/schema';
import { CustomerBillingDto } from '../dto/entity/customer-billing.dto';
import { CustomerBillingDetailDto } from '../dto/entity/customer-billing-detail.dto';
import { type CustomerBillingView, CustomerBillingViewValues } from '../dto/entity/customer-billing-view';
import { IntercompanyBalanceDto } from '../dto/entity/intercompany-balance.dto';
import type { ResolvedLineTaxes } from '../dto/entity/resolved-taxes.dto';
import type {
  B2bBillingLineInput,
  CreateB2bBillingInput,
  CreatedBilling,
  CreateShopBillingInput,
  ShopBillingLineInput,
} from '../dto/request/create-delivery-billing.dto';
import type { SetCustomerBillingEInvoiceDto } from '../dto/request/set-customer-billing-e-invoice.dto';
import {
  CustomerBillingDomainRepository,
  type InvoiceItem,
  type InvoiceRegistration,
  type InvoiceUnit,
} from '../repositories/customer-billing.repository';
import { CustomerBillingLinesDomainRepository } from '../repositories/customer-billing-lines.repository';
import { CustomerBillingPaymentsDomainService } from './customer-billing-payments.service';
import { InvoiceNumbersDomainService } from './invoice-numbers.service';
import { TaxResolutionDomainService } from './tax-resolution.service';

interface InvoiceParties {
  seller: InvoiceRegistration & { partyLegalName: string };
  buyer: InvoiceRegistration & { partyLegalName: string };
}

@Injectable()
export class CustomerBillingDomainService {
  private readonly logger = new Logger(CustomerBillingDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    invoiceNumber: { column: customerBilling.invoiceNumber, type: 'string' },
    sellerRegistrationNumber: { column: customerBilling.sellerRegistrationNumber, type: 'string' },
    buyerRegistrationNumber: { column: customerBilling.buyerRegistrationNumber, type: 'string' },
  };

  private static readonly FILTER_FIELD_MAP: FieldMap = {
    invoiceDate: { column: customerBilling.invoiceDate, type: 'string' },
    documentType: { column: customerBilling.documentType, type: 'string' },
    paymentStatus: { column: customerBilling.paymentStatus, type: 'string' },
    dueDate: { column: customerBilling.dueDate, type: 'string' },
    orderId: { column: customerBilling.orderId, type: 'string' },
    siteId: { column: customerBilling.siteId, type: 'string' },
    buyerSiteId: { column: customerBilling.buyerSiteId, type: 'string' },
    createdAt: { column: customerBilling.createdAt, type: 'string' },
  };

  constructor(
    private readonly repository: CustomerBillingDomainRepository,
    private readonly linesRepository: CustomerBillingLinesDomainRepository,
    private readonly taxResolution: TaxResolutionDomainService,
    private readonly invoiceNumbers: InvoiceNumbersDomainService,
    private readonly paymentsService: CustomerBillingPaymentsDomainService,
  ) {}

  // Raises the supplying site's tax invoice for what a B2B delivery took to another of our sites under another tax
  // registration: taxes each line, numbers it in the seller registration's series and writes it in the caller's
  // transaction; to another legal entity it is a sale, owed by its due date
  async createForB2bDelivery(input: CreateB2bBillingInput): Promise<CreatedBilling> {
    this.assertLines(input.lines);
    const { seller, buyer } = await this.requireParties(input);
    const [items, units] = await Promise.all([
      this.requireItems(input.lines.map((line) => line.inventoryItemId)),
      this.requireUnits(input.lines.map((line) => line.uomId)),
    ]);
    const priced = input.lines.flatMap((line) => {
      const item = items.get(line.inventoryItemId);
      const unit = units.get(line.uomId);
      return item && unit ? [{ line, item, unit, unitPrice: this.unitPrice(line.taxableValue, line.unitQty) }] : [];
    });
    const resolved = await this.taxResolution.resolve({
      countryCode: seller.countryCode,
      taxDate: input.invoiceDate,
      currencyCode: input.currencyCode,
      placeOfSupplyJurisdictionId: buyer.jurisdictionId,
      sameJurisdiction: seller.jurisdictionId === buyer.jurisdictionId,
      lines: priced.map(({ line, item, unitPrice }) => ({
        inventoryItemId: item.id,
        itemName: item.name,
        taxClassId: item.taxClassId,
        unitPrice,
        taxableValue: line.taxableValue,
      })),
    });
    const subtotal = resolved.reduce((sum, line) => sum + line.taxableValue, 0n);
    const taxAmount = resolved.reduce((sum, line) => sum + line.taxAmount, 0n);

    return this.repository.transaction(async () => {
      const invoiceNumber = await this.nextInvoiceNumber(input, seller.id);
      const invoice = await this.repository.create({
        ...this.headerOf(input, invoiceNumber),
        sellerRegistrationId: seller.id,
        sellerRegistrationNumber: seller.registrationNumber,
        sellerLegalName: seller.partyLegalName,
        buyerRegistrationId: buyer.id,
        buyerRegistrationNumber: buyer.registrationNumber,
        buyerLegalName: buyer.partyLegalName,
        buyerSiteId: input.buyerSiteId,
        buyerLegalEntityId: input.buyerLegalEntityId,
        placeOfSupplyJurisdictionId: buyer.jurisdictionId,
        subtotal,
        taxAmount,
        totalAmount: subtotal + taxAmount,
        paymentTermId: input.payment ? input.payment.paymentTermId : null,
        dueDate: input.payment ? input.payment.dueDate : null,
        paymentStatus: input.payment ? CustomerBillingPaymentStatusValues.UNPAID : null,
        eInvoiceRequired: seller.eInvoicingRequired,
      });
      const lines = await this.linesRepository.createMany(
        priced.map(({ line, item, unit, unitPrice }, index) => {
          const taxes = resolved[index];
          return {
            customerBillingId: invoice.id,
            lineNumber: index + 1,
            lineType: CustomerBillingLineTypeValues.ITEM,
            orderItemId: line.orderItemId,
            inventoryItemId: item.id,
            itemName: item.name,
            itemSku: item.sku,
            commodityCode: item.commodityCode,
            uomId: unit.id,
            uomSymbol: unit.symbol,
            unitQty: line.unitQty,
            stockQty: line.stockQty,
            unitPrice,
            taxableValue: taxes.taxableValue,
            taxAmount: taxes.taxAmount,
            lineTotal: taxes.taxableValue + taxes.taxAmount,
            taxClassId: taxes.taxClassId,
            taxGroupId: taxes.taxGroupId,
          };
        }),
      );
      await this.createTaxes(lines, resolved);
      this.logger.log(`Raised customer invoice ${invoiceNumber} for delivery ${input.orderDeliveryId}`);
      return {
        id: invoice.id,
        invoiceNumber,
        subtotal,
        taxAmount,
        totalAmount: subtotal + taxAmount,
        lines: priced.map(({ line, unitPrice }, index) => ({
          orderItemId: line.orderItemId,
          unitPrice,
          taxableValue: resolved[index].taxableValue,
          taxAmount: resolved[index].taxAmount,
        })),
      };
    });
  }

  // Raises a shop's invoice for what an order handed over, at the order's own prices and tax, with its charges and
  // discount as their own lines, in the caller's transaction: under the site's tax registration, or numbered in the
  // site's own series and naming the legal entity when it has none
  async createForShopDelivery(input: CreateShopBillingInput): Promise<CreatedBilling> {
    this.assertLines(input.lines);
    const seller = await this.sellerOf(input);
    const subtotal =
      input.lines.reduce((sum, line) => sum + line.taxableValue, 0n) +
      input.charges.reduce((sum, charge) => sum + charge.amount, 0n);
    const taxAmount = input.lines.reduce((sum, line) => sum + line.taxAmount, 0n);

    return this.repository.transaction(async () => {
      const invoiceNumber = await this.nextInvoiceNumber(input, seller.registrationId);
      const invoice = await this.repository.create({
        ...this.headerOf(input, invoiceNumber),
        sellerRegistrationId: seller.registrationId,
        sellerRegistrationNumber: seller.registrationNumber,
        sellerLegalName: seller.legalName,
        buyerRegistrationId: null,
        buyerRegistrationNumber: null,
        buyerLegalName: input.buyerLegalName,
        buyerSiteId: null,
        buyerLegalEntityId: null,
        placeOfSupplyJurisdictionId: null,
        subtotal,
        taxAmount,
        totalAmount: subtotal + taxAmount,
        paymentTermId: null,
        dueDate: null,
        paymentStatus: null,
        eInvoiceRequired: false,
      });
      await this.linesRepository.createMany([
        ...input.lines.map((line, index) => ({
          customerBillingId: invoice.id,
          lineNumber: index + 1,
          lineType: CustomerBillingLineTypeValues.ITEM,
          orderItemId: line.orderItemId,
          itemName: line.name,
          itemSku: line.code,
          unitQty: new Decimal(line.quantity).toString(),
          unitPrice: line.unitPrice,
          taxableValue: line.taxableValue,
          taxAmount: line.taxAmount,
          lineTotal: line.taxableValue + line.taxAmount,
        })),
        ...input.charges.map((charge, index) => ({
          customerBillingId: invoice.id,
          lineNumber: input.lines.length + index + 1,
          lineType: CustomerBillingLineTypeValues.CHARGE,
          itemName: charge.name,
          unitQty: '1',
          unitPrice: charge.amount,
          taxableValue: charge.amount,
          taxAmount: 0n,
          lineTotal: charge.amount,
        })),
      ]);
      this.logger.log(`Raised customer invoice ${invoiceNumber} for delivery ${input.orderDeliveryId}`);
      return {
        id: invoice.id,
        invoiceNumber,
        subtotal,
        taxAmount,
        totalAmount: subtotal + taxAmount,
        lines: input.lines.map((line) => ({
          orderItemId: line.orderItemId,
          unitPrice: line.unitPrice,
          taxableValue: line.taxableValue,
          taxAmount: line.taxAmount,
        })),
      };
    });
  }

  // Records the e-invoice reference the tax authority gave an invoice or credit note, entered once it is registered
  async setEInvoice(dto: SetCustomerBillingEInvoiceDto, legalEntityId: string): Promise<SuccessResponseDto> {
    const invoice = await this.repository.findById(dto.id);
    if (!invoice) throw new NotFoundException('Customer invoice not found.');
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
  async findById(id: string): Promise<CustomerBillingDetailDto> {
    const invoice = await this.repository.findDetailById(id);
    if (!invoice) throw new NotFoundException('Customer invoice not found.');
    const [lines, taxes, creditNotes, payments] = await Promise.all([
      this.linesRepository.findByInvoice(id),
      this.linesRepository.findTaxesByInvoice(id),
      this.repository.findCreditNotes(id),
      this.paymentsService.findByInvoice(id),
    ]);
    const outstanding = invoice.paymentStatus === null ? null : await this.paymentsService.findOutstanding(id);
    return CustomerBillingDetailDto.from(invoice, lines, taxes, { creditNotes, payments, outstanding });
  }

  // Returns an invoice's lines in line order
  findLines(id: string): Promise<CustomerBillingLine[]> {
    return this.linesRepository.findByInvoice(id);
  }

  // The invoice a delivery was billed on, refused when it was not billed
  async requireInvoiceOfDelivery(orderDeliveryId: string): Promise<CustomerBilling> {
    const invoice = await this.repository.findInvoiceOfDelivery(orderDeliveryId);
    if (invoice) return invoice;
    throw new NotFoundException('This delivery was not billed, so there is no invoice to credit.');
  }

  // Returns one page of the invoices the site issued, or of those addressed to it, newest first by default
  findForTable(
    siteId: string,
    view: CustomerBillingView,
    state: TableState,
  ): Promise<{ result: CustomerBillingDto[]; count: number }> {
    const where =
      view === CustomerBillingViewValues.RECEIVED
        ? eq(customerBilling.buyerSiteId, siteId)
        : and(eq(customerBilling.siteId, siteId), pendingOnly(view));
    return this.findPage(where, state);
  }

  // Returns one page of the invoices the legal entity issued, of those addressed to it, or of its own still waiting for
  // their e-invoice reference, newest first by default
  findForLegalEntityTable(
    legalEntityId: string,
    view: CustomerBillingView,
    state: TableState,
  ): Promise<{ result: CustomerBillingDto[]; count: number }> {
    const where =
      view === CustomerBillingViewValues.RECEIVED
        ? eq(customerBilling.buyerLegalEntityId, legalEntityId)
        : and(eq(customerBilling.legalEntityId, legalEntityId), pendingOnly(view));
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
  ): Promise<{ result: CustomerBillingDto[]; count: number }> {
    const fieldMap = {
      ...CustomerBillingDomainService.SEARCH_FIELD_MAP,
      ...CustomerBillingDomainService.FILTER_FIELD_MAP,
    };
    const sort = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { limit = 20, offset = 0 } = state.pagination;
    const { result, count } = await this.repository.findForTable({
      where: and(
        where,
        FilterProcessor.buildWhere(state.filters, CustomerBillingDomainService.FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, CustomerBillingDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: sort.length > 0 ? sort : [desc(customerBilling.invoiceDate), desc(customerBilling.invoiceNumber)],
      limit,
      offset,
    });
    return { result: result.map((row) => CustomerBillingDto.from(row)), count };
  }

  // The header every billing of a delivery shares: its seller's site, the buyer's party, the order and delivery, its number,
  // date, currency and addresses
  private headerOf(
    input: CreateB2bBillingInput | CreateShopBillingInput,
    invoiceNumber: string,
  ): Pick<
    NewCustomerBilling,
    | 'legalEntityId'
    | 'siteId'
    | 'documentType'
    | 'partyId'
    | 'orderId'
    | 'orderDeliveryId'
    | 'invoiceNumber'
    | 'invoiceDate'
    | 'currencyCode'
    | 'sellerAddress'
    | 'buyerAddress'
    | 'createdBy'
  > {
    return {
      legalEntityId: input.legalEntityId,
      siteId: input.siteId,
      documentType: CustomerBillingDocumentTypeValues.INVOICE,
      partyId: input.partyId,
      orderId: input.orderId,
      orderDeliveryId: input.orderDeliveryId,
      invoiceNumber,
      invoiceDate: input.invoiceDate,
      currencyCode: input.currencyCode,
      sellerAddress: input.sellerAddress,
      buyerAddress: input.buyerAddress,
      createdBy: input.createdBy,
    };
  }

  // Takes the invoice's number in the seller registration's series, or the site's without one
  private nextInvoiceNumber(
    input: CreateB2bBillingInput | CreateShopBillingInput,
    sellerRegistrationId: string | null,
  ): Promise<string> {
    return this.invoiceNumbers.next({
      sellerRegistrationId,
      siteId: input.siteId,
      fiscalYearStartMonth: input.fiscalYearStartMonth,
      documentType: CustomerBillingDocumentTypeValues.INVOICE,
      invoiceDate: input.invoiceDate,
    });
  }

  // Writes each line's tax per component
  private async createTaxes(lines: CustomerBillingLine[], resolved: ResolvedLineTaxes[]): Promise<void> {
    const lineIds = new Map(lines.map((line) => [line.lineNumber, line.id]));
    await this.linesRepository.createTaxes(
      resolved.flatMap((line, index) => {
        const customerBillingLineId = lineIds.get(index + 1);
        if (customerBillingLineId === undefined) return [];
        return line.taxes.map(
          (tax): NewCustomerBillingLineTax => ({
            customerBillingLineId,
            taxComponentId: tax.taxComponentId,
            componentCode: tax.componentCode,
            componentName: tax.componentName,
            rate: tax.rate,
            taxableValue: tax.taxableValue,
            taxAmount: tax.taxAmount,
          }),
        );
      }),
    );
  }

  // Who sells on a shop invoice: the site's tax registration, or without one the legal entity's own legal name
  private async sellerOf(
    input: CreateShopBillingInput,
  ): Promise<{ registrationId: string | null; registrationNumber: string | null; legalName: string }> {
    if (input.sellerRegistrationId !== null) {
      const registrations = await this.repository.findRegistrations([input.sellerRegistrationId]);
      const seller = this.requireRegistration(registrations, input.sellerRegistrationId, input.legalEntityId, 'Seller');
      return {
        registrationId: seller.id,
        registrationNumber: seller.registrationNumber,
        legalName: seller.partyLegalName,
      };
    }
    const legalName = await this.repository.findLegalEntityLegalName(input.legalEntityId);
    if (!legalName) {
      throw new BadRequestException({
        label: 'Seller Has No Legal Name',
        detail: "Add the legal name of the site's company before it bills its customers.",
      });
    }
    return { registrationId: null, registrationNumber: null, legalName };
  }

  // An invoice needs at least one line, each with a positive quantity and a taxable value of zero or more
  private assertLines(lines: (B2bBillingLineInput | ShopBillingLineInput)[]): void {
    if (lines.length === 0) {
      throw new BadRequestException({ label: 'No Lines', detail: 'An invoice needs at least one line.' });
    }
    const invalid = lines.findIndex(
      (line) =>
        new Decimal('unitQty' in line ? line.unitQty : line.quantity).lte(0) ||
        ('stockQty' in line && new Decimal(line.stockQty).lte(0)) ||
        line.taxableValue < 0n,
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
  private async requireParties(input: CreateB2bBillingInput): Promise<InvoiceParties> {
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
function pendingOnly(view: CustomerBillingView): SQL | undefined {
  if (view !== CustomerBillingViewValues.E_INVOICE_PENDING) return undefined;
  return and(eq(customerBilling.eInvoiceRequired, true), isNull(customerBilling.eInvoiceReference));
}
