import type { CreateSupplierBillingDto } from '@commerce/supplier-billing/dto/request/create-supplier-billing.dto';
import type { InvoiceableGoodsReceiptsQueryDto } from '@commerce/supplier-billing/dto/request/invoiceable-goods-receipts-query.dto';
import type { ReleaseSupplierBillingHoldDto } from '@commerce/supplier-billing/dto/request/release-supplier-billing-hold.dto';
import type { SendSupplierBillingEmailDto } from '@commerce/supplier-billing/dto/request/send-supplier-billing-email.dto';
import type { SupplierBillingLineDto } from '@commerce/supplier-billing/dto/request/supplier-billing-line.dto';
import type { UpdateSupplierBillingDto } from '@commerce/supplier-billing/dto/request/update-supplier-billing.dto';
import type { InvoiceableGoodsReceiptResponseDto } from '@commerce/supplier-billing/dto/response/invoiceable-goods-receipt-response.dto';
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
import type { CreateSupplierEnrollmentDto } from '@commerce/supplier-enrollments/dto/request/create-supplier-enrollment.dto';
import type { UpdateSupplierEnrollmentDto } from '@commerce/supplier-enrollments/dto/request/update-supplier-enrollment.dto';
import type { CreatedSupplierEnrollmentResponseDto } from '@commerce/supplier-enrollments/dto/response/created-supplier-enrollment-response.dto';
import type { SupplierEnrollmentCountsResponseDto } from '@commerce/supplier-enrollments/dto/response/supplier-enrollment-counts-response.dto';
import type { SupplierEnrollmentDetailResponseDto } from '@commerce/supplier-enrollments/dto/response/supplier-enrollment-detail-response.dto';
import type { SupplierEnrollmentRowResponseDto } from '@commerce/supplier-enrollments/dto/response/supplier-enrollment-row-response.dto';
import type { SupplierEnrollmentTableResponseDto } from '@commerce/supplier-enrollments/dto/response/supplier-enrollment-table-response.dto';
import type { UpdateSupplierSiteItemDto } from '@commerce/supplier-items/dto/request/update-supplier-site-item.dto';
import type { SupplierItemCountsResponseDto } from '@commerce/supplier-items/dto/response/supplier-item-counts-response.dto';
import type { SupplierSiteItemRowResponseDto } from '@commerce/supplier-items/dto/response/supplier-site-item-row-response.dto';
import type { SupplierSiteItemRowTableResponseDto } from '@commerce/supplier-items/dto/response/supplier-site-item-row-table-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';

@Injectable()
export class SiteSuppliersGatewayService {
  private readonly logger = new Logger(SiteSuppliersGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
    private readonly billingDocuments: SupplierBillingDocumentsService,
  ) {}

  // Enrolls a supplier at the session site
  create(dto: CreateSupplierEnrollmentDto): Promise<CreateResponseDto<CreatedSupplierEnrollmentResponseDto>> {
    this.logger.log(`site.suppliers.create — supplierId: ${dto.supplierId}`);
    return this.nats.send('commerce', 'site.suppliers.create', dto);
  }

  // Records a draft invoice of the supplier at this site; payment term and due date come from its enrollment
  createInvoice(
    supplierId: string,
    dto: CreateSupplierBillingDto,
  ): Promise<CreateResponseDto<SupplierBillingResponseDto>> {
    this.logger.log(`site.suppliers.billing.create — supplierId: ${supplierId}, number: ${dto.documentNumber}`);
    return this.nats.send('commerce', 'site.suppliers.billing.create', { ...dto, supplierId });
  }

  // Adds an item line invoicing a received lot, or a charge line, to an invoice
  createInvoiceLine(supplierBillingId: string, dto: SupplierBillingLineDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.suppliers.billing.lines.create — invoiceId: ${supplierBillingId}`);
    return this.nats.send('commerce', 'site.suppliers.billing.lines.create', { ...dto, supplierBillingId });
  }

  // Updates a supplier's enrollment picks and flags at the session site
  update(supplierId: string, dto: UpdateSupplierEnrollmentDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.suppliers.update — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'site.suppliers.update', { ...dto, supplierId });
  }

  // Updates this site's terms for a supplier item (preferred, lead time)
  async updateSiteItem(supplierSiteItemId: string, dto: UpdateSupplierSiteItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.suppliers.siteItems.update — id: ${supplierSiteItemId}`);
    return this.nats.send('commerce', 'site.suppliers.siteItems.update', { id: supplierSiteItemId, ...dto });
  }

  // Updates an invoice's header
  updateInvoice(id: string, dto: UpdateSupplierBillingDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.suppliers.billing.update — id: ${id}`);
    return this.nats.send('commerce', 'site.suppliers.billing.update', { ...dto, id });
  }

  // Updates a line of an invoice
  updateInvoiceLine(supplierBillingId: string, id: string, dto: SupplierBillingLineDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.suppliers.billing.lines.update — id: ${id}`);
    return this.nats.send('commerce', 'site.suppliers.billing.lines.update', { ...dto, id, supplierBillingId });
  }

  // Activates or deactivates a supplier's own enrollment at the session site
  setActive(supplierId: string, isActive: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`site.suppliers.setActive — supplierId: ${supplierId}, isActive: ${isActive}`);
    return this.nats.send('commerce', 'site.suppliers.setActive', { supplierId, isActive });
  }

  // Posts a draft invoice, setting the final cost of the stock it invoices
  postInvoice(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.suppliers.billing.post — id: ${id}`);
    return this.nats.send('commerce', 'site.suppliers.billing.post', { id });
  }

  // Releases an open hold of an invoice with a reason
  releaseInvoiceHold(
    supplierBillingId: string,
    id: string,
    dto: ReleaseSupplierBillingHoldDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.suppliers.billing.holds.release — invoiceId: ${supplierBillingId}, hold: ${id}`);
    return this.nats.send('commerce', 'site.suppliers.billing.holds.release', { ...dto, supplierBillingId, id });
  }

  // Emails a posted self-invoice with its PDF to the supplier
  async sendInvoiceEmail(
    supplierId: string,
    id: string,
    dto: SendSupplierBillingEmailDto,
    orgId: string,
  ): Promise<SuccessResponseDto> {
    const invoice = await this.findInvoiceById(supplierId, id, orgId);
    const recipient = await this.billingDocuments.email(invoice, dto.email);
    this.logger.log(`site.suppliers.billing.sendEmail — id: ${id}, recipient: ${recipient}`);
    return { success: true, message: `Self-invoice "${invoice.documentNumber}" emailed to ${recipient}.` };
  }

  // Returns a supplier's enrollment at the session site, enrolled or not, with the site's name
  async findById(supplierId: string, orgId: string): Promise<SupplierEnrollmentDetailResponseDto> {
    this.logger.log(`site.suppliers.findById — supplierId: ${supplierId}`);
    const row = await this.nats.send<SupplierEnrollmentDetailResponseDto>('commerce', 'site.suppliers.findById', {
      supplierId,
    });
    const [enriched] = await this.ownerNames.withSiteNames(orgId, [row]);
    return enriched;
  }

  // Returns a supplier item's detail with this site's terms and price in force
  async findSiteItemById(supplierItemId: string): Promise<SupplierSiteItemRowResponseDto> {
    this.logger.log(`site.suppliers.siteItems.findById — supplierItemId: ${supplierItemId}`);
    return this.nats.send('commerce', 'site.suppliers.siteItems.findById', { supplierItemId });
  }

  // Returns one of the supplier's invoices with its lines and holds
  async findInvoiceById(supplierId: string, id: string, orgId: string): Promise<SupplierBillingDetailResponseDto> {
    this.logger.log(`site.suppliers.billing.findById — supplierId: ${supplierId}, id: ${id}`);
    const invoice = await this.nats.send<Omit<SupplierBillingDetailResponseDto, 'siteName' | 'siteCode'>>(
      'commerce',
      'site.suppliers.billing.findById',
      { supplierId, id },
    );
    const [named] = await this.ownerNames.withSiteNames(orgId, [invoice]);
    return named;
  }

  // Returns the legal entity's suppliers with their enrollment at this site for the data table, named by core
  async findForTable(userId: string, orgId: string): Promise<SupplierEnrollmentTableResponseDto> {
    this.logger.log('site.suppliers.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-site-suppliers');

    const { result, count } = await this.nats.send<{ result: SupplierEnrollmentRowResponseDto[]; count: number }>(
      'commerce',
      'site.suppliers.table',
      state,
    );

    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }

  // Returns an enrolled supplier's site items at this site for the data table
  async findSiteItemsTable(supplierId: string, userId: string): Promise<SupplierSiteItemRowTableResponseDto> {
    this.logger.log(`site.suppliers.siteItems.table — supplierId: ${supplierId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-site-supplier-${supplierId}-site-items`,
    );

    const { result, count } = await this.nats.send<{ result: SupplierSiteItemRowResponseDto[]; count: number }>(
      'commerce',
      'site.suppliers.siteItems.table',
      { supplierId, ...state },
    );

    return { result, count, state, activeViewId };
  }

  // Returns the supplier's invoices at this site for the data table
  async findInvoicesTable(supplierId: string, userId: string, orgId: string): Promise<SupplierBillingTableResponseDto> {
    this.logger.log(`site.suppliers.billing.table — supplierId: ${supplierId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-site-supplier-${supplierId}-invoices`,
    );
    const { result, count } = await this.nats.send<{
      result: Omit<SupplierBillingResponseDto, 'siteName' | 'siteCode'>[];
      count: number;
    }>('commerce', 'site.suppliers.billing.table', { supplierId, ...state });
    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }

  // Returns the supplier's posted receipt lots at this site still to invoice, oldest receipt first
  findInvoiceableGoodsReceipts(
    supplierId: string,
    query: InvoiceableGoodsReceiptsQueryDto,
  ): Promise<InvoiceableGoodsReceiptResponseDto[]> {
    this.logger.log(
      `site.suppliers.billing.invoiceableGoodsReceipts — supplierId: ${supplierId}, purchaseOrderId: ${query.purchaseOrderId}`,
    );
    return this.nats.send('commerce', 'site.suppliers.billing.invoiceableGoodsReceipts', { ...query, supplierId });
  }

  // Counts the lines and holds of one of the supplier's invoices, one per tab of its detail page
  findInvoiceCounts(supplierId: string, id: string): Promise<SupplierBillingCountsResponseDto> {
    this.logger.log(`site.suppliers.billing.findCounts — supplierId: ${supplierId}, id: ${id}`);
    return this.nats.send('commerce', 'site.suppliers.billing.findCounts', { supplierId, id });
  }

  // Counts a supplier's items, quotations and invoices at this site
  findCounts(supplierId: string): Promise<SupplierEnrollmentCountsResponseDto> {
    this.logger.log(`site.suppliers.findCounts — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'site.suppliers.findCounts', { supplierId });
  }

  // Counts a supplier item's prices this site reads
  findSiteItemCounts(supplierItemId: string): Promise<SupplierItemCountsResponseDto> {
    this.logger.log(`site.suppliers.siteItems.findCounts — supplierItemId: ${supplierItemId}`);
    return this.nats.send('commerce', 'site.suppliers.siteItems.findCounts', { supplierItemId });
  }

  // Renders a posted self-invoice as a PDF
  async downloadInvoicePdf(supplierId: string, id: string, orgId: string): Promise<SupplierBillingPdf> {
    this.logger.log(`site.suppliers.billing.downloadPdf — id: ${id}`);
    return this.billingDocuments.renderPdf(await this.findInvoiceById(supplierId, id, orgId));
  }

  // Removes a supplier's enrollment at the session site
  async delete(supplierId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.suppliers.delete — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'site.suppliers.delete', { supplierId });
  }

  // Removes a line from an invoice
  deleteInvoiceLine(supplierBillingId: string, id: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.suppliers.billing.lines.delete — id: ${id}`);
    return this.nats.send('commerce', 'site.suppliers.billing.lines.delete', { supplierBillingId, id });
  }
}
