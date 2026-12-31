import {
  LE_CUSTOMER_BILLING_TABLE_SLUGS,
  type LeCustomerBillingView,
} from '@commerce/customer-billing/constants/customer-billing.constants';
import type { RecordCustomerBillingSettlementDto } from '@commerce/customer-billing/dto/request/record-customer-billing-settlement.dto';
import type { SetCustomerBillingEInvoiceDto } from '@commerce/customer-billing/dto/request/set-customer-billing-e-invoice.dto';
import type { CreatedCustomerBillingSettlementResponseDto } from '@commerce/customer-billing/dto/response/created-customer-billing-settlement-response.dto';
import type {
  LeCustomerBillingDetailResponseDto,
  UnnamedLeCustomerBillingDetail,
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
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

type UnnamedCustomerBillingRow = Omit<CustomerBillingResponseDto, 'sellerSite' | 'buyerSite'> & {
  siteId: string;
  buyerSiteId: string | null;
};

@Injectable()
export class LeCustomerBillingGatewayService {
  private readonly logger = new Logger(LeCustomerBillingGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly names: CustomerBillingNamesService,
    private readonly documents: CustomerBillingDocumentsService,
  ) {}

  // Records a settlement of an invoice another of our companies owes the legal entity, on both companies' books
  createSettlement(
    id: string,
    dto: RecordCustomerBillingSettlementDto,
  ): Promise<CreateResponseDto<CreatedCustomerBillingSettlementResponseDto>> {
    this.logger.log(`le.customerBilling.settlements.create — id: ${id}, method: ${dto.method}`);
    return this.nats.send('commerce', 'le.customerBilling.settlements.create', { id, ...dto });
  }

  // Records the tax authority's e-invoice reference on an invoice or credit note
  setEInvoice(id: string, dto: SetCustomerBillingEInvoiceDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.customerBilling.setEInvoice — id: ${id}`);
    return this.nats.send('commerce', 'le.customerBilling.setEInvoice', { id, ...dto });
  }

  // Returns an invoice for its detail page, without its settlements for a user who may not view them
  async findDetail(id: string, orgId: string, showSettlements: boolean): Promise<LeCustomerBillingDetailResponseDto> {
    const invoice = await this.findById(id, orgId);
    return showSettlements ? invoice : { ...invoice, settlements: [] };
  }

  // Returns one customer invoice the legal entity issued or received, with both sites named
  async findById(id: string, orgId: string): Promise<LeCustomerBillingDetailResponseDto> {
    this.logger.log(`le.customerBilling.findById — id: ${id}`);
    const invoice = await this.nats.send<UnnamedLeCustomerBillingDetail>('commerce', 'le.customerBilling.findById', {
      id,
    });
    const [named] = await this.names.withSites(orgId, [invoice]);
    return named;
  }

  // Returns one page of the invoices the legal entity issued, received, or still owes an e-invoice reference on
  async findForTable(
    view: LeCustomerBillingView,
    userId: string,
    orgId: string,
  ): Promise<CustomerBillingTableResponseDto> {
    this.logger.log(`le.customerBilling.table — view: ${view}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      LE_CUSTOMER_BILLING_TABLE_SLUGS[view],
    );
    const { result, count } = await this.nats.send<{ result: UnnamedCustomerBillingRow[]; count: number }>(
      'commerce',
      'le.customerBilling.table',
      { view, ...state },
    );
    return { result: await this.names.withSites(orgId, result), count, state, activeViewId };
  }

  // Renders a customer invoice or credit note as its PDF
  async downloadPdf(id: string, orgId: string): Promise<CustomerBillingPdf> {
    return this.documents.renderPdf(await this.findById(id, orgId));
  }
}
