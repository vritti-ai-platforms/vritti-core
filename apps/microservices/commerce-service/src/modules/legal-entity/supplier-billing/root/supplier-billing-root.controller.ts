import type { InvoiceableDeliveryCostDto } from '@domain/supplier-billing/dto/entity/invoiceable-delivery-cost.dto';
import type { InvoiceableImportsDto } from '@domain/supplier-billing/dto/entity/invoiceable-imports.dto';
import type { InvoiceableOrderLineDto } from '@domain/supplier-billing/dto/entity/invoiceable-order-line.dto';
import type {
  SupplierBillingDetailDto,
  SupplierBillingDto,
} from '@domain/supplier-billing/dto/entity/supplier-billing.dto';
import type { SupplierBillingCountsDto } from '@domain/supplier-billing/dto/entity/supplier-billing-counts.dto';
import { LeCreateSupplierBillingDto } from '@domain/supplier-billing/dto/request/le-create-supplier-billing.dto';
import { LeInvoiceableGoodsReceiptsQueryDto } from '@domain/supplier-billing/dto/request/le-invoiceable-goods-receipts-query.dto';
import { LeInvoiceableOrderLinesQueryDto } from '@domain/supplier-billing/dto/request/le-invoiceable-order-lines-query.dto';
import { UpdateSupplierBillingDto } from '@domain/supplier-billing/dto/request/update-supplier-billing.dto';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import { assertServingPurchasingOrg } from '@domain/supplier-item-prices/price-workspace';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcLeCurrencyCode, RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type { InvoiceableGoodsReceiptWithDisplayDto } from '@/modules/site/suppliers/billing/root/dto/entity/invoiceable-goods-receipt-with-display.dto';
import { SupplierBillingService } from '@/modules/site/suppliers/billing/root/services/supplier-billing.service';
import { SelfBillingService } from '@/modules/site/suppliers/billing/self-billing/services/self-billing.service';

@Controller()
export class LeSupplierBillingRootController {
  private readonly logger = new Logger(LeSupplierBillingRootController.name);

  constructor(
    private readonly invoicesService: SupplierBillingDomainService,
    private readonly service: SupplierBillingService,
    private readonly selfBillingService: SelfBillingService,
  ) {}

  // Records a draft invoice of a supplier at one of the legal entity's sites
  @MessagePattern({ cmd: 'le.supplierBilling.create' })
  create(
    @Payload() dto: LeCreateSupplierBillingDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<SupplierBillingDto>> {
    const { siteId, ...invoice } = dto;
    this.logger.log(`le.supplierBilling.create — supplierId: ${invoice.supplierId}, site: ${siteId}`);
    assertServingPurchasingOrg(headers, invoice.purchasingOrganizationId);
    return this.service.create(invoice, {
      siteId,
      leCurrencyCode: headers.leCurrencyCode,
    });
  }

  // Updates an invoice's header
  @MessagePattern({ cmd: 'le.supplierBilling.update' })
  update(
    @Payload() dto: UpdateSupplierBillingDto,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.update — id: ${dto.id}`);
    return this.service.update(dto, leCurrencyCode);
  }

  // Posts a draft invoice, setting the final cost of the stock it invoices
  @MessagePattern({ cmd: 'le.supplierBilling.post' })
  post(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.post — id: ${data.id}`);
    return this.service.post(data.id, headers.leCurrencyCode, headers.userId || null);
  }

  // Cancels an invoice, reversing its costing and invoiced quantities when it was posted
  @MessagePattern({ cmd: 'le.supplierBilling.cancel' })
  cancel(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.cancel — id: ${data.id}`);
    return this.selfBillingService.cancel(data.id, headers.leCurrencyCode);
  }

  // Returns an invoice with its lines and holds
  @MessagePattern({ cmd: 'le.supplierBilling.findById' })
  findById(
    @Payload() data: { id: string },
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<SupplierBillingDetailDto> {
    this.logger.log(`le.supplierBilling.findById — id: ${data.id}`);
    return this.invoicesService.findById(data.id, leCurrencyCode);
  }

  // Returns the invoices of the legal entity's sites for the data table
  @MessagePattern({ cmd: 'le.supplierBilling.table' })
  table(@Payload() state: TableState): Promise<{ result: SupplierBillingDto[]; count: number }> {
    this.logger.log('le.supplierBilling.table');
    return this.invoicesService.findForTable(state);
  }

  // Counts an invoice's lines and holds, one per tab of its detail page
  @MessagePattern({ cmd: 'le.supplierBilling.findCounts' })
  findCounts(@Payload() data: { id: string }): Promise<SupplierBillingCountsDto> {
    this.logger.log(`le.supplierBilling.findCounts — id: ${data.id}`);
    return this.invoicesService.findCounts(data.id);
  }

  // Returns a supplier's posted receipt lots at one of the legal entity's sites still to invoice, for an invoice's line picker
  @MessagePattern({ cmd: 'le.supplierBilling.invoiceableGoodsReceipts' })
  invoiceableGoodsReceipts(
    @Payload() query: LeInvoiceableGoodsReceiptsQueryDto,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<InvoiceableGoodsReceiptWithDisplayDto[]> {
    this.logger.log(
      `le.supplierBilling.invoiceableGoodsReceipts — supplierId: ${query.supplierId}, site: ${query.siteId}`,
    );
    return this.service.findInvoiceableGoodsReceipts(query, leCurrencyCode);
  }

  // Returns a supplier's order lines whose invoice may come before the goods, for the invoice line picker
  @MessagePattern({ cmd: 'le.supplierBilling.invoiceableOrderLines' })
  invoiceableOrderLines(@Payload() query: LeInvoiceableOrderLinesQueryDto): Promise<InvoiceableOrderLineDto[]> {
    this.logger.log(
      `le.supplierBilling.invoiceableOrderLines — supplierId: ${query.supplierId}, site: ${query.siteId}`,
    );
    return this.invoicesService.findInvoiceableOrderLines(query);
  }

  // Returns what goods receipts took of freight, insurance and customs that an invoice can settle, for its line picker
  @MessagePattern({ cmd: 'le.supplierBilling.invoiceableDeliveryCosts' })
  invoiceableDeliveryCosts(@Payload() data: { id: string }): Promise<InvoiceableDeliveryCostDto[]> {
    this.logger.log(`le.supplierBilling.invoiceableDeliveryCosts — id: ${data.id}`);
    return this.invoicesService.findInvoiceableDeliveryCosts(data.id);
  }

  // Returns what of import consignments an invoice can charge: costs its supplier bills and duty it paid for us
  @MessagePattern({ cmd: 'le.supplierBilling.invoiceableImports' })
  invoiceableImports(@Payload() data: { id: string }): Promise<InvoiceableImportsDto> {
    this.logger.log(`le.supplierBilling.invoiceableImports — id: ${data.id}`);
    return this.invoicesService.findInvoiceableImports(data.id);
  }

  // Deletes a draft invoice
  @MessagePattern({ cmd: 'le.supplierBilling.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
