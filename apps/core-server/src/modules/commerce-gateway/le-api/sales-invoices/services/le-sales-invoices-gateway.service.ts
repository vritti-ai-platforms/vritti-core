import {
  LE_SALES_INVOICE_TABLE_SLUGS,
  type LeSalesInvoiceView,
} from '@commerce/sales-invoices/constants/sales-invoice.constants';
import type { RecordSalesInvoiceSettlementDto } from '@commerce/sales-invoices/dto/request/record-sales-invoice-settlement.dto';
import type { SetSalesInvoiceEInvoiceDto } from '@commerce/sales-invoices/dto/request/set-sales-invoice-e-invoice.dto';
import type { CreatedSalesInvoiceSettlementResponseDto } from '@commerce/sales-invoices/dto/response/created-sales-invoice-settlement-response.dto';
import type {
  LeSalesInvoiceDetailResponseDto,
  UnnamedLeSalesInvoiceDetail,
} from '@commerce/sales-invoices/dto/response/sales-invoice-detail-response.dto';
import type { SalesInvoiceResponseDto } from '@commerce/sales-invoices/dto/response/sales-invoice-response.dto';
import type { SalesInvoiceTableResponseDto } from '@commerce/sales-invoices/dto/response/sales-invoice-table-response.dto';
import {
  SalesInvoiceDocumentsService,
  type SalesInvoicePdf,
} from '@commerce/sales-invoices/services/sales-invoice-documents.service';
import { SalesInvoiceNamesService } from '@commerce/sales-invoices/services/sales-invoice-names.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

type UnnamedSalesInvoiceRow = Omit<SalesInvoiceResponseDto, 'sellerSite' | 'buyerSite'> & {
  siteId: string;
  buyerSiteId: string;
};

@Injectable()
export class LeSalesInvoicesGatewayService {
  private readonly logger = new Logger(LeSalesInvoicesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly names: SalesInvoiceNamesService,
    private readonly documents: SalesInvoiceDocumentsService,
  ) {}

  // Records a settlement of an invoice another of our companies owes the legal entity, on both companies' books
  createSettlement(
    id: string,
    dto: RecordSalesInvoiceSettlementDto,
  ): Promise<CreateResponseDto<CreatedSalesInvoiceSettlementResponseDto>> {
    this.logger.log(`le.salesInvoices.settlements.create — id: ${id}, method: ${dto.method}`);
    return this.nats.send('commerce', 'le.salesInvoices.settlements.create', { id, ...dto });
  }

  // Records the tax authority's e-invoice reference on an invoice or credit note
  setEInvoice(id: string, dto: SetSalesInvoiceEInvoiceDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.salesInvoices.setEInvoice — id: ${id}`);
    return this.nats.send('commerce', 'le.salesInvoices.setEInvoice', { id, ...dto });
  }

  // Returns one sales invoice the legal entity issued or received, with both sites named
  async findById(id: string, orgId: string): Promise<LeSalesInvoiceDetailResponseDto> {
    this.logger.log(`le.salesInvoices.findById — id: ${id}`);
    const invoice = await this.nats.send<UnnamedLeSalesInvoiceDetail>('commerce', 'le.salesInvoices.findById', { id });
    const [named] = await this.names.withSites(orgId, [invoice]);
    return named;
  }

  // Returns one page of the invoices the legal entity issued, received, or still owes an e-invoice reference on
  async findForTable(view: LeSalesInvoiceView, userId: string, orgId: string): Promise<SalesInvoiceTableResponseDto> {
    this.logger.log(`le.salesInvoices.table — view: ${view}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      LE_SALES_INVOICE_TABLE_SLUGS[view],
    );
    const { result, count } = await this.nats.send<{ result: UnnamedSalesInvoiceRow[]; count: number }>(
      'commerce',
      'le.salesInvoices.table',
      { view, ...state },
    );
    return { result: await this.names.withSites(orgId, result), count, state, activeViewId };
  }

  // Renders a sales invoice or credit note as its PDF
  async downloadPdf(id: string, orgId: string): Promise<SalesInvoicePdf> {
    return this.documents.renderPdf(await this.findById(id, orgId));
  }
}
