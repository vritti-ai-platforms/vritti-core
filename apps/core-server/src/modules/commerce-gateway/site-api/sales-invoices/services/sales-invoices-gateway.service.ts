import {
  SALES_INVOICE_TABLE_SLUGS,
  type SalesInvoiceView,
} from '@commerce/sales-invoices/constants/sales-invoice.constants';
import type {
  SalesInvoiceDetailResponseDto,
  UnnamedSalesInvoiceDetail,
} from '@commerce/sales-invoices/dto/response/sales-invoice-detail-response.dto';
import type { SalesInvoiceResponseDto } from '@commerce/sales-invoices/dto/response/sales-invoice-response.dto';
import type { SalesInvoiceTableResponseDto } from '@commerce/sales-invoices/dto/response/sales-invoice-table-response.dto';
import {
  SalesInvoiceDocumentsService,
  type SalesInvoicePdf,
} from '@commerce/sales-invoices/services/sales-invoice-documents.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import { OwnerNameService, type SiteRef } from '@/owner-names/owner-name.service';

type UnnamedSalesInvoiceRow = Omit<SalesInvoiceResponseDto, 'sellerSite' | 'buyerSite'> & {
  siteId: string;
  buyerSiteId: string;
};

@Injectable()
export class SalesInvoicesGatewayService {
  private readonly logger = new Logger(SalesInvoicesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
    private readonly documents: SalesInvoiceDocumentsService,
  ) {}

  // Returns one sales invoice the site issued or received, with its lines, taxes and both sites named
  async findById(id: string, orgId: string): Promise<SalesInvoiceDetailResponseDto> {
    this.logger.log(`site.salesInvoices.findById — id: ${id}`);
    const invoice = await this.nats.send<UnnamedSalesInvoiceDetail>('commerce', 'site.salesInvoices.findById', { id });
    const [named] = await this.withSites(orgId, [invoice]);
    return named;
  }

  // Returns one page of the invoices the site issued, or of those addressed to it, with both sites named
  async findForTable(view: SalesInvoiceView, userId: string, orgId: string): Promise<SalesInvoiceTableResponseDto> {
    this.logger.log(`site.salesInvoices.table — view: ${view}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, SALES_INVOICE_TABLE_SLUGS[view]);
    const { result, count } = await this.nats.send<{ result: UnnamedSalesInvoiceRow[]; count: number }>(
      'commerce',
      'site.salesInvoices.table',
      { view, ...state },
    );
    return { result: await this.withSites(orgId, result), count, state, activeViewId };
  }

  // Renders a sales invoice as its tax invoice PDF
  async downloadPdf(id: string, orgId: string): Promise<SalesInvoicePdf> {
    return this.documents.renderPdf(await this.findById(id, orgId));
  }

  // Replaces each row's seller and buyer site ids with the sites' id, name and code
  private async withSites<T extends { siteId: string; buyerSiteId: string }>(
    orgId: string,
    rows: T[],
  ): Promise<(Omit<T, 'siteId' | 'buyerSiteId'> & { sellerSite: SiteRef; buyerSite: SiteRef })[]> {
    const withSeller = await this.ownerNames.withSiteRefs(orgId, rows, 'siteId', 'sellerSite');
    const withBoth = await this.ownerNames.withSiteRefs(orgId, withSeller, 'buyerSiteId', 'buyerSite');
    return withBoth.map(({ siteId: _siteId, buyerSiteId: _buyerSiteId, ...row }) => row);
  }
}
