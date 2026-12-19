import {
  CUSTOMER_BILLING_TABLE_SLUGS,
  type CustomerBillingView,
} from '@commerce/customer-billing/constants/customer-billing.constants';
import type {
  CustomerBillingDetailResponseDto,
  UnnamedCustomerBillingDetail,
} from '@commerce/customer-billing/dto/response/customer-billing-detail-response.dto';
import type { CustomerBillingResponseDto } from '@commerce/customer-billing/dto/response/customer-billing-response.dto';
import type { CustomerBillingTableResponseDto } from '@commerce/customer-billing/dto/response/customer-billing-table-response.dto';
import {
  CustomerBillingDocumentsService,
  type CustomerBillingPdf,
} from '@commerce/customer-billing/services/customer-billing-documents.service';
import { CustomerBillingNamesService } from '@commerce/customer-billing/services/customer-billing-names.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';

type UnnamedCustomerBillingRow = Omit<CustomerBillingResponseDto, 'sellerSite' | 'buyerSite'> & {
  siteId: string;
  buyerSiteId: string | null;
};

@Injectable()
export class CustomerBillingGatewayService {
  private readonly logger = new Logger(CustomerBillingGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly names: CustomerBillingNamesService,
    private readonly documents: CustomerBillingDocumentsService,
  ) {}

  // Returns one customer invoice the site issued or received, with its lines, taxes and both sites named
  async findById(id: string, orgId: string): Promise<CustomerBillingDetailResponseDto> {
    this.logger.log(`site.customerBilling.findById — id: ${id}`);
    const invoice = await this.nats.send<UnnamedCustomerBillingDetail>('commerce', 'site.customerBilling.findById', {
      id,
    });
    const [named] = await this.names.withSites(orgId, [invoice]);
    return named;
  }

  // Returns one page of the invoices the site issued, or of those addressed to it, with both sites named
  async findForTable(
    view: CustomerBillingView,
    userId: string,
    orgId: string,
  ): Promise<CustomerBillingTableResponseDto> {
    this.logger.log(`site.customerBilling.table — view: ${view}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      CUSTOMER_BILLING_TABLE_SLUGS[view],
    );
    const { result, count } = await this.nats.send<{ result: UnnamedCustomerBillingRow[]; count: number }>(
      'commerce',
      'site.customerBilling.table',
      { view, ...state },
    );
    return { result: await this.names.withSites(orgId, result), count, state, activeViewId };
  }

  // Renders a customer invoice as its tax invoice PDF
  async downloadPdf(id: string, orgId: string): Promise<CustomerBillingPdf> {
    return this.documents.renderPdf(await this.findById(id, orgId));
  }
}
