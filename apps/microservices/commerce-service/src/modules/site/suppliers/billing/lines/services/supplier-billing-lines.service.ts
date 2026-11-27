import type { AddSupplierBillingLineDto } from '@domain/supplier-billing/dto/request/add-supplier-billing-line.dto';
import type { UpdateSupplierBillingLineDto } from '@domain/supplier-billing/dto/request/update-supplier-billing-line.dto';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import { SupplierBillingLinesDomainService } from '@domain/supplier-billing/services/supplier-billing-lines.service';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SupplierBillingService } from '../../root/services/supplier-billing.service';

@Injectable()
export class SupplierBillingLinesService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly invoicesService: SupplierBillingService,
    private readonly invoicesDomainService: SupplierBillingDomainService,
    private readonly linesService: SupplierBillingLinesDomainService,
  ) {}

  // Adds a validated line; on a posted invoice the PO line invoiced counters and stock costing move with it, in one
  // transaction
  async create(dto: AddSupplierBillingLineDto, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const { supplierBillingId, ...fields } = dto;
    const invoice = await this.invoicesDomainService.findEditableOrThrow(supplierBillingId);
    this.invoicesService.assertNotReceiveWithInvoiceDraft(invoice);
    const line = await this.linesService.prepare(invoice, fields);
    return this.database.runInTransaction(() =>
      this.invoicesService.changeLines(invoice, leCurrencyCode, () => this.linesService.create(invoice, line)),
    );
  }

  // Replaces a line with a validated one; on a posted invoice the PO line invoiced counters and stock costing move with
  // it, in one transaction
  async update(dto: UpdateSupplierBillingLineDto, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const { id, supplierBillingId, ...fields } = dto;
    const invoice = await this.invoicesDomainService.findEditableOrThrow(supplierBillingId);
    this.invoicesService.assertNotReceiveWithInvoiceDraft(invoice);
    await this.linesService.findOnInvoiceOrThrow(invoice.id, id);
    const line = await this.linesService.prepare(invoice, fields, { excludeLineId: id });
    return this.database.runInTransaction(() =>
      this.invoicesService.changeLines(invoice, leCurrencyCode, () => this.linesService.update(invoice, id, line)),
    );
  }

  // Removes a line; on a posted invoice the PO line invoiced counters and stock costing move with it, in one transaction
  async delete(supplierBillingId: string, id: string, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const invoice = await this.invoicesDomainService.findEditableOrThrow(supplierBillingId);
    await this.linesService.findOnInvoiceOrThrow(invoice.id, id);
    return this.database.runInTransaction(() =>
      this.invoicesService.changeLines(invoice, leCurrencyCode, () => this.linesService.delete(invoice, id)),
    );
  }
}
