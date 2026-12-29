import type { AddSupplierBillingLineDto } from '@domain/supplier-billing/dto/request/add-supplier-billing-line.dto';
import type { RefuseSupplierBillingLineDto } from '@domain/supplier-billing/dto/request/refuse-supplier-billing-line.dto';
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

  // Adds a validated line, with what it bills beyond the goods received on a line of its own; on a posted invoice the PO
  // line invoiced counters and stock costing move with it, in one transaction
  async create(dto: AddSupplierBillingLineDto, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const { supplierBillingId, ...fields } = dto;
    const invoice = await this.invoicesDomainService.findEditableOrThrow(supplierBillingId);
    this.invoicesService.assertNotReceiveWithInvoiceDraft(invoice);
    const [line, ...awaiting] = await this.linesService.prepareEntered(invoice, fields);
    return this.database.runInTransaction(() =>
      this.invoicesService.changeLines(invoice, leCurrencyCode, async () => {
        const result = await this.linesService.create(invoice, line);
        await this.linesService.createMany(invoice, awaiting);
        return result;
      }),
    );
  }

  // Replaces a line with a validated one; on a posted invoice the PO line invoiced counters and stock costing move with
  // it, in one transaction
  async update(dto: UpdateSupplierBillingLineDto, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const { id, supplierBillingId, ...fields } = dto;
    const invoice = await this.invoicesDomainService.findEditableOrThrow(supplierBillingId);
    this.invoicesService.assertNotReceiveWithInvoiceDraft(invoice);
    await this.linesService.findOnInvoiceOrThrow(invoice.id, id);
    const [line, ...awaiting] = await this.linesService.prepareEntered(invoice, fields, { excludeLineId: id });
    return this.database.runInTransaction(() =>
      this.invoicesService.changeLines(invoice, leCurrencyCode, async () => {
        const result = await this.linesService.update(invoice, id, line);
        await this.linesService.createMany(invoice, awaiting);
        return result;
      }),
    );
  }

  // Refuses what a line bills of goods not received, so only what came is owed, or takes that back; on a posted invoice
  // its credit note follows, in one transaction
  async setRefused(dto: RefuseSupplierBillingLineDto, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const invoice = await this.invoicesDomainService.findEditableOrThrow(dto.supplierBillingId);
    const line = await this.linesService.findOnInvoiceOrThrow(invoice.id, dto.id);
    await this.database.runInTransaction(() =>
      this.invoicesService.changeLines(invoice, leCurrencyCode, () =>
        this.linesService.setRefused(invoice, line, dto.isRefused),
      ),
    );
    return {
      success: true,
      message: dto.isRefused
        ? `What was not received is taken off what is owed on "${invoice.documentNumber}".`
        : `"${invoice.documentNumber}" waits for the goods again.`,
    };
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
