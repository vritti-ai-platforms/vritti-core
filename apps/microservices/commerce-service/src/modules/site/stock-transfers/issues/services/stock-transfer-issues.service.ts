import { InventoryItemLedgerDomainService } from '@domain/inventory-item-ledger/services/inventory-item-ledger.service';
import {
  InventoryItemQuantsDomainRepository,
  type PickQuantRow,
} from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import { LocationsDomainService } from '@domain/locations/services/locations.service';
import { planFefoPicks } from '@domain/order-allocations/order-stock-plan';
import { PaymentTermRulesDomainService } from '@domain/payment-term-rules/services/payment-term-rules.service';
import { PaymentTermsDomainService } from '@domain/payment-terms/services/payment-terms.service';
import type {
  CreatedTransferIssueInvoice,
  CreatedTransferIssueInvoiceLine,
} from '@domain/sales-invoices/dto/request/create-transfer-issue-invoice.dto';
import { SalesInvoicesDomainService } from '@domain/sales-invoices/services/sales-invoices.service';
import type { StockTransferIssueDto } from '@domain/stock-transfers/dto/entity/stock-transfer-issue.dto';
import type { StockTransferIssuePlanDto } from '@domain/stock-transfers/dto/entity/stock-transfer-issue-plan.dto';
import type { StockTransferIssueRowDto } from '@domain/stock-transfers/dto/entity/stock-transfer-issue-row.dto';
import { remainingOf } from '@domain/stock-transfers/dto/entity/stock-transfer-item-row.dto';
import { StockTransferPlanItemDto } from '@domain/stock-transfers/dto/entity/stock-transfer-plan-item.dto';
import type {
  CreateStockTransferIssueDto,
  StockTransferIssueLineDto,
  StockTransferTransportDocumentDto,
} from '@domain/stock-transfers/dto/request/create-stock-transfer-issue.dto';
import type { ReverseStockTransferIssueDto } from '@domain/stock-transfers/dto/request/reverse-stock-transfer-issue.dto';
import type { StockTransferIssuePlanQueryDto } from '@domain/stock-transfers/dto/request/stock-transfer-issue-plan-query.dto';
import type { TransferSiteContextDto } from '@domain/stock-transfers/dto/request/transfer-site-context.dto';
import type { StockTransferIssueLineRow } from '@domain/stock-transfers/repositories/stock-transfer-issue-lines.repository';
import type { StockTransferIssueRow } from '@domain/stock-transfers/repositories/stock-transfer-issues.repository';
import type { StockTransferItemRow } from '@domain/stock-transfers/repositories/stock-transfer-items.repository';
import type { StockTransferRow } from '@domain/stock-transfers/repositories/stock-transfers.repository';
import { StockTransferIssuesDomainService } from '@domain/stock-transfers/services/stock-transfer-issues.service';
import { StockTransferItemsDomainService } from '@domain/stock-transfers/services/stock-transfer-items.service';
import { isIntercompany, StockTransfersDomainService } from '@domain/stock-transfers/services/stock-transfers.service';
import { transferTracking } from '@domain/stock-transfers/transfer-tracking';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import {
  type TransportDocumentRequirement,
  TransportDocumentRulesDomainService,
} from '@domain/transport-document-rules/services/transport-document-rules.service';
import { Injectable, Logger } from '@nestjs/common';
import type { Address } from '@vritti/api-sdk/address';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { CurrencyAmountDto, type CurrencyCode } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import {
  CostSourceTypeValues,
  InventoryItemLedgerReferenceTypeValues,
  InventoryItemLedgerTypeValues,
  type NewStockTransferIssueLine,
  SalesInvoiceSourceTypeValues,
  type StockTransferDocumentType,
  StockTransferDocumentTypeValues,
  StockTransferStatusValues,
} from '@/db/schema';
import { PurchaseOrderingService } from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { creditsByItem, StockTransferCreditsService } from '../../credits/services/stock-transfer-credits.service';

export type CreatedStockTransferIssue = {
  id: string;
  issueNumber: string;
  documentType: StockTransferDocumentType;
  salesInvoiceId: string | null;
  salesInvoiceNumber: string | null;
};

// Stock taken from one quant for one transfer item, in the item's stock unit; sold to another legal entity, at the
// quant's cost marked up, per stock unit in minor units
type IssueTake = { quant: PickQuantRow; quantity: Decimal; unitPrice: bigint | null };

// One transfer item's part of an issue: the quants it is taken from, their value at cost and, sold to another legal
// entity, at the transfer price, in minor units
type IssueItemPart = {
  item: StockTransferItemRow;
  takes: IssueTake[];
  quantity: Decimal;
  value: bigint;
  saleValue: bigint | null;
};

// What a transfer to another legal entity is sold on, as it was snapshotted when it was requested
type IntercompanySale = { markupPercent: string; paymentTermId: string };

@Injectable()
export class StockTransferIssuesService {
  private readonly logger = new Logger(StockTransferIssuesService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly transfersService: StockTransfersDomainService,
    private readonly itemsService: StockTransferItemsDomainService,
    private readonly issuesService: StockTransferIssuesDomainService,
    private readonly quantsService: InventoryItemQuantsDomainService,
    private readonly quantsRepository: InventoryItemQuantsDomainRepository,
    private readonly ledgerService: InventoryItemLedgerDomainService,
    private readonly locationsService: LocationsDomainService,
    private readonly transportDocumentRulesService: TransportDocumentRulesDomainService,
    private readonly salesInvoicesService: SalesInvoicesDomainService,
    private readonly paymentTermsService: PaymentTermsDomainService,
    private readonly paymentTermRulesService: PaymentTermRulesDomainService,
    private readonly supplierBillingService: SupplierBillingDomainService,
    private readonly supplierBillingHoldsService: SupplierBillingHoldsDomainService,
    private readonly orderingService: PurchaseOrderingService,
    private readonly creditsService: StockTransferCreditsService,
  ) {}

  // Issues stock of a requested transfer from the supplying site, in one transaction: takes it out of the picked quants
  // there, puts it into the receiving site's transit location keeping each quant's lot, supplier and unit cost, and
  // raises a tax invoice when the sites are under different registrations. To another legal entity it is a sale: each
  // quant goes at its cost marked up, which becomes its cost at the receiving site, the invoice is owed under the
  // enrolled payment term, and the receiving legal entity books it at once, held until the site receives the stock. An
  // issue may cover part of what is left, and never more; the transport document the sending region's rule names is
  // required once the consignment reaches its threshold
  async create(
    dto: CreateStockTransferIssueDto,
    headers: NatsHeaders,
    currencyCode: CurrencyCode,
  ): Promise<CreateResponseDto<CreatedStockTransferIssue>> {
    const transfer = await this.transfersService.findDetailOrThrow(dto.id);
    this.transfersService.assertMay(
      this.transfersService.blockersOf(transfer, headers.siteId).issue,
      'Cannot Issue Stock',
    );
    this.assertSites(transfer, dto.supplyingSite, dto.receivingSite);
    const senderAddress = requireSiteAddress(dto.supplyingSite, 'supplying');
    const receiverAddress = requireSiteAddress(dto.receivingSite, 'receiving');
    const documentType = this.issuesService.documentTypeOf(
      transfer.supplyingRegistrationId,
      transfer.receivingRegistrationId,
    );
    const registrations = this.invoiceRegistrationsOf(transfer, documentType);
    const today = this.orderingService.todayAt(headers.siteTimezone);
    const issueDate = dto.issueDate ? dto.issueDate : today;
    this.assertNotAhead(issueDate, today);
    const transportRule = await this.transportRuleOf(transfer, dto.supplyingSite);
    const sale = intercompanySaleOf(transfer);
    const payment = sale ? await this.paymentOf(sale, issueDate) : null;

    const created = await this.database.runInTransaction(async () => {
      await this.issuesService.lockTransfer(transfer.id);
      const items = await this.itemsService.findAllOfTransfer(transfer.id);
      const quants = await this.quantsRepository.findPickQuants(
        items.map((item) => item.inventoryItemId),
        true,
      );
      const parts = this.partsOf(dto.lines, items, quants, sale);
      const value = parts.reduce((sum, part) => sum + part.value, 0n);
      if (documentType === StockTransferDocumentTypeValues.DELIVERY_NOTE) {
        this.assertTransportDocument(value, currencyCode, transportRule, dto.transportDocument);
      }

      const issue = await this.issuesService.create({
        siteId: headers.siteId,
        legalEntityId: headers.legalEntityId,
        stockTransferId: transfer.id,
        receivingSiteId: transfer.siteId,
        issueDate,
        documentType,
        currencyCode,
        value,
        ...this.transportDocumentColumnsOf(transportRule, dto.transportDocument),
        senderAddress,
        receiverAddress,
        postedBy: headers.userId,
      });
      const notes = `Stock transfer ${transfer.transferNumber}, issue ${issue.issueNumber}`;

      for (const part of parts) {
        for (const take of part.takes) {
          await this.quantsService.adjustQuantScoped(take.quant.quantId, {
            tracking: transferTracking(part.item.tracking),
            delta: take.quantity.negated().toNumber(),
          });
        }
        await this.writeLedger(transfer.id, part, InventoryItemLedgerTypeValues.TRANSFER_OUT, -1, notes);
      }

      await this.issuesService.enterSite(transfer.siteId, transfer.legalEntityId);
      const transitLocationId = await this.locationsService.findOrCreateTransit();
      const lines: NewStockTransferIssueLine[] = [];
      for (const part of parts) {
        for (const take of part.takes) {
          const { quant: transit } = await this.quantsService.createQuantScoped({
            inventoryItemId: part.item.inventoryItemId,
            locationId: transitLocationId,
            tracking: transferTracking(part.item.tracking),
            quantity: take.quantity.toNumber(),
            unitCost: take.unitPrice ?? take.quant.unitCost,
            lotId: take.quant.lotId,
            supplierId: take.quant.supplierId,
            costCurrency: currencyCode,
            sourceType: CostSourceTypeValues.STOCK_TRANSFER,
            sourceId: issue.id,
          });
          lines.push({
            issueId: issue.id,
            stockTransferItemId: part.item.id,
            sourceQuantId: take.quant.quantId,
            locationId: take.quant.locationId,
            lotId: take.quant.lotId,
            supplierId: take.quant.supplierId,
            stockQty: take.quantity.toNumber(),
            unitCost: take.quant.unitCost,
            unitPrice: take.unitPrice,
            transitQuantId: transit.id,
          });
        }
        await this.writeLedger(transfer.id, part, InventoryItemLedgerTypeValues.TRANSFER_IN, 1, notes);
      }
      await this.issuesService.enterSite(headers.siteId, headers.legalEntityId);
      await this.issuesService.addLines(lines);

      if (!registrations) {
        return { issue, salesInvoice: null };
      }
      const invoice = await this.salesInvoicesService.createForTransferIssue({
        siteId: headers.siteId,
        legalEntityId: headers.legalEntityId,
        buyerSiteId: transfer.siteId,
        buyerLegalEntityId: transfer.legalEntityId,
        sellerRegistrationId: registrations.seller,
        buyerRegistrationId: registrations.buyer,
        sourceId: issue.id,
        invoiceDate: issueDate,
        fiscalYearStartMonth: dto.supplyingSite.fiscalYearStartMonth,
        currencyCode,
        lines: parts.map((part) => ({
          stockTransferItemId: part.item.id,
          inventoryItemId: part.item.inventoryItemId,
          uomId: part.item.stockUomId,
          unitQty: part.quantity.toString(),
          stockQty: part.quantity.toString(),
          taxableValue: part.saleValue ?? part.value,
        })),
        payment,
        sellerAddress: senderAddress,
        buyerAddress: receiverAddress,
        createdBy: headers.userId,
      });
      await this.issuesService.setSalesInvoice(issue.id, invoice.id);
      this.assertTransportDocument(invoice.totalAmount, currencyCode, transportRule, dto.transportDocument);
      if (payment) {
        await this.bookAtReceivingLegalEntity(transfer, parts, invoice, payment, {
          issueDate,
          currencyCode,
          receivingCurrencyCode: dto.receivingSite.currencyCode,
          headers,
        });
      }
      return { issue, salesInvoice: invoice };
    });

    const { issue, salesInvoice } = created;
    this.logger.log(`site.stockTransfers.issues.create — ${issue.issueNumber} of ${transfer.transferNumber}`);
    return {
      success: true,
      message: `Issue "${issue.issueNumber}" posted.`,
      data: {
        id: issue.id,
        issueNumber: issue.issueNumber,
        documentType: issue.documentType,
        salesInvoiceId: salesInvoice ? salesInvoice.id : null,
        salesInvoiceNumber: salesInvoice ? salesInvoice.invoiceNumber : null,
      },
    };
  }

  // Takes back an issue nothing of which has arrived, in one transaction: the stock returns to the quants it was picked
  // from at its cost and leaves the receiving site's transit location, the items go back to be issued, and its tax
  // invoice is credited in full — to another legal entity its copy at the receiving site too, which stops waiting
  async reverse(dto: ReverseStockTransferIssueDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const issue = await this.issuesService.findDetailOrThrow(dto.issueId);
    const transfer = await this.transfersService.findDetailOrThrow(issue.stockTransferId);
    this.assertReversible(issue, transfer, headers.siteId);
    if (dto.supplyingSite.siteId !== transfer.supplyingSiteId) {
      throw new BadRequestException({ label: 'Wrong Sites', detail: "The site given isn't this transfer's supplier." });
    }
    const today = this.orderingService.todayAt(headers.siteTimezone);

    await this.database.runInTransaction(async () => {
      await this.issuesService.lockTransfer(transfer.id);
      const lines = await this.issuesService.findLinesOfIssue(issue.id);
      const arrived = lines.find((line) => new Decimal(line.settledQty).greaterThan(0));
      if (arrived) {
        throw new BadRequestException({
          label: 'Already Arriving',
          detail: `Some of "${arrived.itemName}" from ${issue.issueNumber} is already received or written off; write off what won't arrive instead.`,
        });
      }
      const notes = `Stock transfer ${transfer.transferNumber}, issue ${issue.issueNumber} taken back: ${dto.reason}`;
      for (const line of lines) {
        await this.quantsService.adjustQuantScoped(line.sourceQuantId, {
          tracking: transferTracking(line.tracking),
          delta: line.stockQty,
        });
      }
      await this.writeLineLedger(transfer.id, lines, InventoryItemLedgerTypeValues.TRANSFER_OUT, 1, notes);
      await this.issuesService.reverse(issue.id, headers.userId, dto.reason);

      if (issue.salesInvoiceId) {
        await this.creditsService.credit({
          transfer,
          salesInvoiceId: issue.salesInvoiceId,
          items: creditsByItem(
            lines.map((line) => ({
              stockTransferItemId: line.stockTransferItemId,
              unitPrice: line.unitPrice,
              unitCost: line.unitCost,
              quantity: new Decimal(line.stockQty),
            })),
          ),
          source: { type: SalesInvoiceSourceTypeValues.STOCK_TRANSFER_ISSUE, id: issue.id },
          creditDate: today < issue.issueDate ? issue.issueDate : today,
          fiscalYearStartMonth: dto.supplyingSite.fiscalYearStartMonth,
          receivingCurrencyCode: issue.currencyCode,
          userId: headers.userId,
        });
      } else {
        await this.issuesService.enterSite(transfer.siteId, transfer.legalEntityId);
      }
      for (const line of lines) {
        await this.quantsService.adjustQuantScoped(line.transitQuantId, {
          tracking: transferTracking(line.tracking),
          delta: -line.stockQty,
        });
      }
      await this.writeLineLedger(transfer.id, lines, InventoryItemLedgerTypeValues.TRANSFER_IN, -1, notes);
      await this.issuesService.enterSite(headers.siteId, headers.legalEntityId);
    });
    this.logger.log(`site.stockTransfers.issues.reverse — ${issue.issueNumber} of ${transfer.transferNumber}`);
    return { success: true, message: `Issue "${issue.issueNumber}" taken back.` };
  }

  // Returns one issue with its lines, which either site reads
  findById(issueId: string): Promise<StockTransferIssueDto> {
    return this.issuesService.findById(issueId);
  }

  // Returns one page of a transfer's issues
  findForTable(transferId: string, state: TableState): Promise<{ result: StockTransferIssueRowDto[]; count: number }> {
    return this.issuesService.findForTable(transferId, state);
  }

  // Proposes how to issue what is left of each item, earliest expiry first from the supplying site's free stock, with
  // the document the issue travels on, its value at cost and whether that reaches the transport document threshold
  async findPlan(
    dto: StockTransferIssuePlanQueryDto,
    siteId: string,
    currencyCode: CurrencyCode,
  ): Promise<StockTransferIssuePlanDto> {
    const transfer = await this.transfersService.findDetailOrThrow(dto.id);
    this.transfersService.assertMay(this.transfersService.blockersOf(transfer, siteId).issue, 'Cannot Issue Stock');
    this.assertSites(transfer, dto.supplyingSite, null);
    const open = (await this.itemsService.findAllOfTransfer(transfer.id)).filter((item) =>
      remainingOf(item).greaterThan(0),
    );
    const quants = await this.quantsRepository.findPickQuants(open.map((item) => item.inventoryItemId));
    const transportRule = await this.transportRuleOf(transfer, dto.supplyingSite);
    const taken = new Map<string, Decimal>();
    const sale = intercompanySaleOf(transfer);
    let valueAtCost = 0n;
    let valueAtTransferPrice = 0n;
    const items = open.map((item) => {
      const remaining = remainingOf(item);
      const picks = planFefoPicks(
        quants.filter((quant) => quant.inventoryItemId === item.inventoryItemId),
        remaining,
        taken,
      );
      const takes = picks.map((pick) => ({ quant: pick.quant, quantity: pick.take, unitPrice: null }));
      valueAtCost += valueAtCostOf(takes);
      if (sale) valueAtTransferPrice += valueAtPriceOf(withTransferPrices(takes, sale.markupPercent));
      return {
        transferItemId: item.id,
        item: StockTransferPlanItemDto.from(item),
        remainingStockQty: remaining.toNumber(),
        picks: picks.map((pick) => ({
          quantId: pick.quant.quantId,
          locationId: pick.quant.locationId,
          locationName: pick.quant.locationName,
          lotId: pick.quant.lotId,
          lotNumber: pick.quant.lotNumber,
          expiryDate: pick.quant.expiryDate,
          availableStockQty: pick.available.toNumber(),
          stockQty: pick.take.toNumber(),
          unitCost: CurrencyAmountDto.from(pick.quant.unitCost, currencyCode),
        })),
      };
    });
    return {
      items,
      documentType: this.issuesService.documentTypeOf(
        transfer.supplyingRegistrationId,
        transfer.receivingRegistrationId,
      ),
      valueAtCost: CurrencyAmountDto.from(valueAtCost, currencyCode),
      transferMarkupPercent: sale ? Number(sale.markupPercent) : null,
      valueAtTransferPrice: sale ? CurrencyAmountDto.from(valueAtTransferPrice, currencyCode) : null,
      transportDocument: transportRule
        ? {
            name: transportRule.documentName,
            threshold: CurrencyAmountDto.from(transportRule.threshold, transportRule.currencyCode),
            requiredAtCost: reachesThreshold(valueAtCost, currencyCode, transportRule),
          }
        : null,
    };
  }

  // Checks the picks of each line and gathers them per item: a transfer item once, each quant the item's and free at
  // the supplying site, never more than a quant holds beyond what is reserved nor more than is left of the item, and whole
  // units for a whole-only stock unit
  private partsOf(
    lines: StockTransferIssueLineDto[],
    items: StockTransferItemRow[],
    quants: PickQuantRow[],
    sale: IntercompanySale | null,
  ): IssueItemPart[] {
    const freeOf = new Map(
      quants.map((quant) => [quant.quantId, new Decimal(quant.quantity).minus(quant.reservedQuantity)]),
    );
    const seen = new Set<string>();
    return lines.map((line, lineIndex) => {
      const field = `lines.${lineIndex}`;
      const item = items.find((candidate) => candidate.id === line.transferItemId);
      if (!item || seen.has(item.id)) {
        throw new BadRequestException({
          label: item ? 'Item Listed Twice' : 'Item Not on Transfer',
          detail: item
            ? `"${item.itemName}" is listed twice; give all its picks on one line.`
            : 'This item is not on the transfer.',
          errors: [{ field: `${field}.transferItemId`, message: item ? 'Listed twice' : 'Not on this transfer' }],
        });
      }
      seen.add(item.id);
      const takes = line.picks.map((pick, pickIndex) => {
        const pickField = `${field}.picks.${pickIndex}`;
        const quant = quants.find((candidate) => candidate.quantId === pick.quantId);
        const free = freeOf.get(pick.quantId);
        if (!quant || free === undefined || quant.inventoryItemId !== item.inventoryItemId) {
          throw new BadRequestException({
            label: 'Stock Not Available',
            detail: `This stock of "${item.itemName}" isn't free to issue at this site.`,
            errors: [{ field: `${pickField}.quantId`, message: 'Not free stock of this item' }],
          });
        }
        const quantity = new Decimal(pick.stockQty);
        if (!item.stockUomAllowDecimal && !quantity.isInteger()) {
          throw new BadRequestException({
            label: 'Whole Units Only',
            detail: `"${item.itemName}" is stocked in whole ${item.stockUomSymbol}.`,
            errors: [{ field: `${pickField}.stockQty`, message: 'Must be a whole number' }],
          });
        }
        if (quantity.greaterThan(free)) {
          throw new BadRequestException({
            label: 'More Than Available',
            detail: `Only ${free.toString()} ${item.stockUomSymbol} of this stock of "${item.itemName}" is free.`,
            errors: [{ field: `${pickField}.stockQty`, message: `At most ${free.toString()}` }],
          });
        }
        freeOf.set(pick.quantId, free.minus(quantity));
        return { quant, quantity, unitPrice: null };
      });
      const quantity = takes.reduce((sum, take) => sum.plus(take.quantity), new Decimal(0));
      const remaining = remainingOf(item);
      if (quantity.greaterThan(remaining)) {
        throw new BadRequestException({
          label: 'More Than Requested',
          detail: `Only ${remaining.toString()} ${item.stockUomSymbol} of "${item.itemName}" is left to issue.`,
          errors: [{ field: `${field}.picks`, message: `At most ${remaining.toString()}` }],
        });
      }
      const priced = sale ? withTransferPrices(takes, sale.markupPercent) : takes;
      return {
        item,
        takes: priced,
        quantity,
        value: valueAtCostOf(priced),
        saleValue: sale ? valueAtPriceOf(priced) : null,
      };
    });
  }

  // The payment term a sale to another legal entity is owed under and the day it falls due from the issue date
  private async paymentOf(
    sale: IntercompanySale,
    issueDate: string,
  ): Promise<{ paymentTermId: string; dueDate: string }> {
    const term = await this.paymentTermsService.findByIdOrThrow(sale.paymentTermId);
    return { paymentTermId: term.id, dueDate: await this.paymentTermRulesService.findFinalDueDate(term, issueDate) };
  }

  // Books the sale at the receiving legal entity as its supplier invoice, line by line as invoiced, and holds it until
  // the site receives what it bills; runs at the receiving site and returns to the supplying one
  private async bookAtReceivingLegalEntity(
    transfer: StockTransferRow,
    parts: IssueItemPart[],
    invoice: CreatedTransferIssueInvoice,
    payment: { paymentTermId: string; dueDate: string },
    context: { issueDate: string; currencyCode: CurrencyCode; receivingCurrencyCode: string; headers: NatsHeaders },
  ): Promise<void> {
    if (!transfer.supplyingRegistrationId) {
      throw new BadRequestException({
        label: 'Tax Registration Needed',
        detail:
          "The supplying site had no tax registration when the transfer was requested, so it can't invoice another company.",
      });
    }
    await this.issuesService.enterSite(transfer.siteId, transfer.legalEntityId);
    const billing = await this.supplierBillingService.createIntercompany({
      siteId: transfer.siteId,
      legalEntityId: transfer.legalEntityId,
      supplierId: transfer.supplierId,
      salesInvoiceId: invoice.id,
      partyTaxRegistrationId: transfer.supplyingRegistrationId,
      documentNumber: invoice.invoiceNumber,
      documentDate: context.issueDate,
      currencyCode: context.currencyCode,
      paymentTermId: payment.paymentTermId,
      dueDate: payment.dueDate,
      subtotal: invoice.subtotal,
      taxAmount: invoice.taxAmount,
      totalAmount: invoice.totalAmount,
      lines: parts.map((part, index) => {
        const line = invoice.lines[index] as CreatedTransferIssueInvoiceLine;
        return {
          stockTransferItemId: part.item.id,
          inventoryItemId: part.item.inventoryItemId,
          uomId: part.item.stockUomId,
          primaryQty: part.quantity.toString(),
          unitPrice: line.unitPrice,
          taxAmount: line.taxAmount,
          lineTotal: line.taxableValue + line.taxAmount,
        };
      }),
      postedBy: context.headers.userId,
    });
    await this.supplierBillingHoldsService.sync(billing.id, context.receivingCurrencyCode);
    await this.issuesService.enterSite(context.headers.siteId, context.headers.legalEntityId);
  }

  // Only the supplying site takes back an issue, once, and only while its transfer is still open
  private assertReversible(issue: StockTransferIssueRow, transfer: StockTransferRow, siteId: string): void {
    if (issue.siteId !== siteId) {
      throw new BadRequestException({
        label: 'Not Your Issue',
        detail: `Only the site that sent ${issue.issueNumber} can take it back.`,
      });
    }
    if (issue.reversedAt !== null) {
      throw new BadRequestException({
        label: 'Already Taken Back',
        detail: `${issue.issueNumber} is already taken back.`,
      });
    }
    if (transfer.status !== StockTransferStatusValues.REQUESTED) {
      throw new BadRequestException({
        label: 'Transfer Closed',
        detail: `${transfer.transferNumber} is ${transfer.status.toLowerCase()}; its issues stand as they are.`,
      });
    }
  }

  // Writes one ledger entry per issue line's item at the site the transaction is in
  private async writeLineLedger(
    transferId: string,
    lines: StockTransferIssueLineRow[],
    type: typeof InventoryItemLedgerTypeValues.TRANSFER_OUT | typeof InventoryItemLedgerTypeValues.TRANSFER_IN,
    sign: 1 | -1,
    notes: string,
  ): Promise<void> {
    const totals = new Map<string, Decimal>();
    for (const line of lines) {
      const total = totals.get(line.inventoryItemId);
      totals.set(line.inventoryItemId, total ? total.plus(line.stockQty) : new Decimal(line.stockQty));
    }
    for (const [inventoryItemId, total] of totals) {
      await this.ledgerService.createEntry({
        inventoryItemId,
        type,
        quantity: total.times(sign).toNumber(),
        referenceType: InventoryItemLedgerReferenceTypeValues.STOCK_TRANSFER,
        referenceId: transferId,
        notes,
      });
    }
  }

  // Refuses sites the gateway named that aren't the transfer's
  private assertSites(
    transfer: StockTransferRow,
    supplyingSite: TransferSiteContextDto,
    receivingSite: TransferSiteContextDto | null,
  ): void {
    const isSupplying = supplyingSite.siteId === transfer.supplyingSiteId;
    const isReceiving = receivingSite === null || receivingSite.siteId === transfer.siteId;
    if (isSupplying && isReceiving) return;
    throw new BadRequestException({ label: 'Wrong Sites', detail: "The sites given aren't this transfer's." });
  }

  // The registrations a tax invoice is raised between, refusing one for a site without a registration; none for a
  // delivery note
  private invoiceRegistrationsOf(
    transfer: StockTransferRow,
    documentType: StockTransferDocumentType,
  ): { seller: string; buyer: string } | null {
    if (documentType === StockTransferDocumentTypeValues.DELIVERY_NOTE) return null;
    if (transfer.supplyingRegistrationId && transfer.receivingRegistrationId) {
      return { seller: transfer.supplyingRegistrationId, buyer: transfer.receivingRegistrationId };
    }
    throw new BadRequestException({
      label: 'Tax Registration Needed',
      detail:
        'Stock moving between a registered and an unregistered site needs a tax invoice, which needs both registrations. Register the other site first.',
    });
  }

  // The transport document rule of the place the supplying site sends from: its region's, else its country's; none
  // where neither has one
  private async transportRuleOf(
    transfer: StockTransferRow,
    supplyingSite: TransferSiteContextDto,
  ): Promise<TransportDocumentRequirement | null> {
    const jurisdictionId = await this.issuesService.sendingJurisdictionOf(
      transfer.supplyingRegistrationId,
      supplyingSite.stateJurisdictionId,
    );
    return this.transportDocumentRulesService.resolve(supplyingSite.countryCode, jurisdictionId);
  }

  // Refuses a consignment that reaches the rule's threshold without its transport document, and a document where no
  // rule names one
  private assertTransportDocument(
    consignmentValue: bigint,
    currencyCode: string,
    rule: TransportDocumentRequirement | null,
    document: StockTransferTransportDocumentDto | null | undefined,
  ): void {
    if (!rule) {
      if (!document) return;
      throw new BadRequestException({
        label: 'No Transport Document Here',
        detail: "Goods sent from this site's region need no transport document; leave it out.",
        errors: [{ field: 'transportDocument', message: 'Not used here' }],
      });
    }
    if (document || !reachesThreshold(consignmentValue, currencyCode, rule)) return;
    throw new BadRequestException({
      label: `${rule.documentName} Required`,
      detail: `This consignment reaches the ${rule.documentName} threshold of the region it is sent from; enter its ${rule.documentName}.`,
      errors: [{ field: 'transportDocument.number', message: `${rule.documentName} required` }],
    });
  }

  // Refuses an issue dated after today at the supplying site
  private assertNotAhead(issueDate: string, today: string): void {
    if (issueDate <= today) return;
    throw new BadRequestException({
      label: 'Future Issue Date',
      detail: `${issueDate} is after today (${today}) at the site; enter the day the stock leaves.`,
      errors: [{ field: 'issueDate', message: "Issue date can't be in the future" }],
    });
  }

  // The transport document's columns on the issue, named as the rule names it; all empty without one
  private transportDocumentColumnsOf(
    rule: TransportDocumentRequirement | null,
    document: StockTransferTransportDocumentDto | null | undefined,
  ) {
    if (!rule || !document) return {};
    return {
      transportDocumentName: rule.documentName,
      transportDocumentNumber: document.number,
      transportDocumentDate: document.date,
      transportDocumentValidUntil: document.validUntil,
      vehicleNumber: document.vehicleNumber,
      transporterName: document.transporterName,
      transporterId: document.transporterId,
      distanceKm: document.distanceKm,
    };
  }

  // Writes one ledger entry for an item's part of the issue at the site the transaction is in
  private async writeLedger(
    transferId: string,
    part: IssueItemPart,
    type: typeof InventoryItemLedgerTypeValues.TRANSFER_OUT | typeof InventoryItemLedgerTypeValues.TRANSFER_IN,
    sign: 1 | -1,
    notes: string,
  ): Promise<void> {
    await this.ledgerService.createEntry({
      inventoryItemId: part.item.inventoryItemId,
      type,
      quantity: part.quantity.times(sign).toNumber(),
      referenceType: InventoryItemLedgerReferenceTypeValues.STOCK_TRANSFER,
      referenceId: transferId,
      notes,
    });
  }
}

// What the takes are worth at their quants' unit costs, in whole minor units
export function valueAtCostOf(takes: IssueTake[]): bigint {
  const exact = takes.reduce(
    (sum, take) => sum.plus(take.quantity.times(take.quant.unitCost.toString())),
    new Decimal(0),
  );
  return BigInt(exact.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0));
}

// What the takes are worth at their transfer prices, in whole minor units
export function valueAtPriceOf(takes: IssueTake[]): bigint {
  const exact = takes.reduce(
    (sum, take) => sum.plus(take.quantity.times((take.unitPrice ?? take.quant.unitCost).toString())),
    new Decimal(0),
  );
  return BigInt(exact.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0));
}

// Prices each take at its quant's cost marked up by the percentage, per stock unit rounded half up to minor units
export function withTransferPrices(takes: IssueTake[], markupPercent: string): IssueTake[] {
  return takes.map((take) => ({ ...take, unitPrice: transferUnitPrice(take.quant.unitCost, markupPercent) }));
}

// One stock unit's transfer price: its cost marked up by the percentage, rounded half up to minor units
export function transferUnitPrice(unitCost: bigint, markupPercent: string): bigint {
  return BigInt(
    new Decimal(unitCost.toString())
      .times(new Decimal(100).plus(markupPercent))
      .div(100)
      .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
      .toFixed(0),
  );
}

// What a transfer to another legal entity is sold on, as snapshotted at its request; none within one legal entity
function intercompanySaleOf(transfer: StockTransferRow): IntercompanySale | null {
  if (!isIntercompany(transfer)) return null;
  if (transfer.transferMarkupPercent === null || transfer.paymentTermId === null) {
    throw new BadRequestException({
      label: 'Transfer Terms Missing',
      detail: `${transfer.transferNumber} goes to another legal entity but was requested without its markup and payment term.`,
    });
  }
  return { markupPercent: transfer.transferMarkupPercent, paymentTermId: transfer.paymentTermId };
}

// Whether a consignment reaches the threshold; a threshold in another currency never applies
export function reachesThreshold(
  value: bigint,
  currencyCode: string,
  threshold: Pick<TransportDocumentRequirement, 'threshold' | 'currencyCode'>,
): boolean {
  return currencyCode === threshold.currencyCode && value >= threshold.threshold;
}

// A site's address for the issue's delivery note and invoice; a site without one can't send or receive stock
function requireSiteAddress(site: TransferSiteContextDto, role: 'supplying' | 'receiving'): Address {
  if (site.address) return site.address;
  throw new BadRequestException({
    label: 'Site Address Needed',
    detail: `The ${role} site has no address. Add it to the site in Cloud, then issue the stock.`,
  });
}
