import type { LeCreateSupplierBillingDto } from '@commerce/supplier-billing/dto/request/le-create-supplier-billing.dto';
import type { LeInvoiceableGoodsReceiptsQueryDto } from '@commerce/supplier-billing/dto/request/le-invoiceable-goods-receipts-query.dto';
import type { LeInvoiceableOrderLinesQueryDto } from '@commerce/supplier-billing/dto/request/le-invoiceable-order-lines-query.dto';
import type { RefuseSupplierBillingLineDto } from '@commerce/supplier-billing/dto/request/refuse-supplier-billing-line.dto';
import type { ReleaseSupplierBillingHoldDto } from '@commerce/supplier-billing/dto/request/release-supplier-billing-hold.dto';
import type { SendSupplierBillingEmailDto } from '@commerce/supplier-billing/dto/request/send-supplier-billing-email.dto';
import type { SupplierBillingLineDto } from '@commerce/supplier-billing/dto/request/supplier-billing-line.dto';
import type { UpdateSupplierBillingDto } from '@commerce/supplier-billing/dto/request/update-supplier-billing.dto';
import type { InvoiceableDeliveryCostResponseDto } from '@commerce/supplier-billing/dto/response/invoiceable-delivery-cost-response.dto';
import type { InvoiceableGoodsReceiptResponseDto } from '@commerce/supplier-billing/dto/response/invoiceable-goods-receipt-response.dto';
import type { InvoiceableImportsResponseDto } from '@commerce/supplier-billing/dto/response/invoiceable-imports-response.dto';
import type { InvoiceableOrderLineResponseDto } from '@commerce/supplier-billing/dto/response/invoiceable-order-line-response.dto';
import type { SupplierBillingCountsResponseDto } from '@commerce/supplier-billing/dto/response/supplier-billing-counts-response.dto';
import type {
  SupplierBillingDetailResponseDto,
  SupplierBillingResponseDto,
} from '@commerce/supplier-billing/dto/response/supplier-billing-response.dto';
import type { SupplierBillingTableResponseDto } from '@commerce/supplier-billing/dto/response/supplier-billing-table-response.dto';
import {
  SupplierBillingDocumentsService,
  type SupplierBillingPdf,
} from '@commerce/supplier-billing/services/supplier-billing-documents.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';

type CommerceSupplierBilling = Omit<SupplierBillingResponseDto, 'siteName' | 'siteCode'>;
type CommerceSupplierBillingDetail = Omit<SupplierBillingDetailResponseDto, 'siteName' | 'siteCode'>;

@Injectable()
export class SupplierBillingGatewayService {
  private readonly logger = new Logger(SupplierBillingGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
    private readonly billingDocuments: SupplierBillingDocumentsService,
  ) {}

  // Records a draft invoice of a supplier at one of the legal entity's sites
  create(dto: LeCreateSupplierBillingDto): Promise<CreateResponseDto<SupplierBillingResponseDto>> {
    this.logger.log(`le.supplierBilling.create — supplierId: ${dto.supplierId}, site: ${dto.siteId}`);
    return this.nats.send('commerce', 'le.supplierBilling.create', dto);
  }

  // Adds an item line invoicing a received lot, or a charge line, to an invoice
  createLine(supplierBillingId: string, dto: SupplierBillingLineDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.lines.create — invoiceId: ${supplierBillingId}`);
    return this.nats.send('commerce', 'le.supplierBilling.lines.create', { ...dto, supplierBillingId });
  }

  // Updates an invoice's header; a posted invoice is re-costed in the legal entity's currency
  update(id: string, dto: UpdateSupplierBillingDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.update — id: ${id}`);
    return this.nats.send('commerce', 'le.supplierBilling.update', { ...dto, id });
  }

  // Updates a line of an invoice
  updateLine(supplierBillingId: string, id: string, dto: SupplierBillingLineDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.lines.update — id: ${id}`);
    return this.nats.send('commerce', 'le.supplierBilling.lines.update', { ...dto, id, supplierBillingId });
  }

  // Refuses what a line bills of goods not received, or keeps it waiting for them
  refuseLine(supplierBillingId: string, id: string, dto: RefuseSupplierBillingLineDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.lines.setRefused — id: ${id}, refused: ${dto.isRefused}`);
    return this.nats.send('commerce', 'le.supplierBilling.lines.setRefused', { ...dto, id, supplierBillingId });
  }

  // Posts a draft invoice, setting the final cost of the stock it invoices
  post(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.post — id: ${id}`);
    return this.nats.send('commerce', 'le.supplierBilling.post', { id });
  }

  // Cancels an invoice, reversing its costing and the order's invoiced quantities when it was posted
  cancel(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.cancel — id: ${id}`);
    return this.nats.send('commerce', 'le.supplierBilling.cancel', { id });
  }

  // Releases an open hold of an invoice with a reason
  releaseHold(supplierBillingId: string, id: string, dto: ReleaseSupplierBillingHoldDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.holds.release — invoiceId: ${supplierBillingId}, hold: ${id}`);
    return this.nats.send('commerce', 'le.supplierBilling.holds.release', { ...dto, supplierBillingId, id });
  }

  // Emails a posted self-invoice with its PDF to the supplier
  async sendEmail(id: string, dto: SendSupplierBillingEmailDto, orgId: string): Promise<SuccessResponseDto> {
    const invoice = await this.findById(id, orgId);
    const recipient = await this.billingDocuments.email(invoice, dto.email);
    this.logger.log(`le.supplierBilling.sendEmail — id: ${id}, recipient: ${recipient}`);
    return { success: true, message: `Self-invoice "${invoice.documentNumber}" emailed to ${recipient}.` };
  }

  // Returns an invoice with its lines and holds, its site named
  async findById(id: string, orgId: string): Promise<SupplierBillingDetailResponseDto> {
    this.logger.log(`le.supplierBilling.findById — id: ${id}`);
    const invoice = await this.nats.send<CommerceSupplierBillingDetail>('commerce', 'le.supplierBilling.findById', {
      id,
    });
    const [named] = await this.ownerNames.withSiteNames(orgId, [invoice]);
    return named;
  }

  // Returns the invoices of the legal entity's sites with server-stored state and site names
  async findForTable(userId: string, orgId: string): Promise<SupplierBillingTableResponseDto> {
    this.logger.log('le.supplierBilling.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-le-supplier-billing');
    const { result, count } = await this.nats.send<{ result: CommerceSupplierBilling[]; count: number }>(
      'commerce',
      'le.supplierBilling.table',
      state,
    );
    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }

  // Returns a supplier's posted receipt lots at one of the legal entity's sites still to invoice, oldest receipt first
  findInvoiceableGoodsReceipts(
    siteId: string,
    query: LeInvoiceableGoodsReceiptsQueryDto,
  ): Promise<InvoiceableGoodsReceiptResponseDto[]> {
    this.logger.log(`le.supplierBilling.invoiceableGoodsReceipts — supplierId: ${query.supplierId}, site: ${siteId}`);
    return this.nats.send('commerce', 'le.supplierBilling.invoiceableGoodsReceipts', { ...query, siteId });
  }

  // Returns a supplier's order lines at one of the legal entity's sites that can be invoiced before the goods come
  findInvoiceableOrderLines(
    siteId: string,
    query: LeInvoiceableOrderLinesQueryDto,
  ): Promise<InvoiceableOrderLineResponseDto[]> {
    this.logger.log(`le.supplierBilling.invoiceableOrderLines — supplierId: ${query.supplierId}, site: ${siteId}`);
    return this.nats.send('commerce', 'le.supplierBilling.invoiceableOrderLines', { ...query, siteId });
  }

  // Returns what goods receipts took of freight, insurance and customs that an invoice can settle
  findInvoiceableDeliveryCosts(id: string): Promise<InvoiceableDeliveryCostResponseDto[]> {
    this.logger.log(`le.supplierBilling.invoiceableDeliveryCosts — id: ${id}`);
    return this.nats.send('commerce', 'le.supplierBilling.invoiceableDeliveryCosts', { id });
  }

  // Returns what of import consignments an invoice can charge
  findInvoiceableImports(id: string): Promise<InvoiceableImportsResponseDto> {
    this.logger.log(`le.supplierBilling.invoiceableImports — id: ${id}`);
    return this.nats.send('commerce', 'le.supplierBilling.invoiceableImports', { id });
  }

  // Counts an invoice's lines and holds, one per tab of its detail page
  findCounts(id: string): Promise<SupplierBillingCountsResponseDto> {
    this.logger.log(`le.supplierBilling.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'le.supplierBilling.findCounts', { id });
  }

  // Renders a posted self-invoice as a PDF
  async downloadPdf(id: string, orgId: string): Promise<SupplierBillingPdf> {
    this.logger.log(`le.supplierBilling.downloadPdf — id: ${id}`);
    return this.billingDocuments.renderPdf(await this.findById(id, orgId));
  }

  // Deletes a draft invoice
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.delete — id: ${id}`);
    return this.nats.send('commerce', 'le.supplierBilling.delete', { id });
  }

  // Removes a line from an invoice
  deleteLine(supplierBillingId: string, id: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.lines.delete — id: ${id}`);
    return this.nats.send('commerce', 'le.supplierBilling.lines.delete', { supplierBillingId, id });
  }
}
